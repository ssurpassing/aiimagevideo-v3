import { fitSeedanceVideo, withVideoQueue } from '@/lib/media/ffmpeg';
import { record } from '@/lib/ops/events';
import { videoExpiry, isExpired } from '@/lib/storage/retention';
import crypto from 'crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { aiTask, v3CreativeSession, type SessionGeneratedAsset } from '@/lib/db/schema';
import { consumeUserCredits, failAndRefund } from '@/lib/billing/credits';
import { mirrorRemoteMediaToR2 } from '@/lib/storage/r2';
import { logSystemEvent } from '@/lib/telemetry';
import {
  findModel,
  getModelDefinition,
  normalizeMediaParams,
  type MediaType,
  type ModelDefinition,
} from './model-catalog';

const KIE_BASE = 'https://api.kie.ai/api/v1';

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function getWebhookHmacSecret(): Promise<string> {
  const envSecret =
    process.env.KIE_WEBHOOK_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.BETTER_AUTH_SECRET ||
    process.env.CRON_SECRET;
  if (envSecret && envSecret.length >= 8) return envSecret;
  const configs = await getRuntimeConfigs();
  return configs.kie_api_key || process.env.KIE_API_KEY || 'aiiv-v3-kie-webhook';
}

export async function signKieCallbackToken(internalTaskId: string): Promise<string> {
  const secret = await getWebhookHmacSecret();
  return crypto
    .createHmac('sha256', secret)
    .update(`kie-cb:${internalTaskId}`)
    .digest('hex')
    .slice(0, 32);
}

export async function verifyKieCallbackToken(
  internalTaskId: string,
  providedSig: string
): Promise<boolean> {
  if (!internalTaskId || !providedSig) return false;
  const expected = await signKieCallbackToken(internalTaskId);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function buildKieCallbackUrl(internalTaskId: string): Promise<string | undefined> {
  const rawBase = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    process.env.APP_URL ||
    ''
  ).trim();
  if (!rawBase.startsWith('https://')) return undefined;
  if (rawBase.includes('localhost') || rawBase.includes('127.0.0.1')) {
    return undefined;
  }
  const sig = await signKieCallbackToken(internalTaskId);
  return `${rawBase.replace(/\/+$/, '')}/api/webhooks/kie?tid=${encodeURIComponent(internalTaskId)}&sig=${encodeURIComponent(sig)}`;
}

export type SubmitMediaParams = {
  userId: string;
  userEmail?: string;
  prompt: string;
  model: string;
  aspectRatio?: string;
  resolution?: string;
  durationSec?: number;
  referenceImageUrls?: string[];
  referenceRoles?: Array<{ url: string; role: string }>;
  sessionId?: string;
  cardId?: string;
  title?: string;
};

class InvalidMediaParams extends Error {
  readonly code = 'INVALID_MEDIA_PARAMS';
}

export function buildKiePayload(
  def: ModelDefinition,
  params: SubmitMediaParams,
  refs: string[],
  callBackUrl?: string
): { endpoint: string; body: Record<string, unknown> } {
  const { aspectRatio: aspect_ratio, resolution, durationSec: duration } =
    normalizeMediaParams(def.id, params);
  const { prompt } = params;
  const model = refs.length ? def.apiModelI2M : def.apiModelT2M;
  if (!model || refs.length > def.maxReferences) {
    throw new InvalidMediaParams(def.name + ' requires ' + (def.supportsTextToMedia ? 0 : 1) +
      '–' + def.maxReferences + ' reference images');
  }
  if (def.promptLimit && (!prompt.trim() || prompt.length > def.promptLimit)) {
    throw new InvalidMediaParams(def.name + ' prompt must contain 1–' + def.promptLimit + ' characters');
  }
  const images = refs.length ? { image_urls: refs } : {};
  const frameRoles = params.referenceRoles?.filter(r =>
    refs.includes(r.url) && (r.role === 'first_frame' || r.role === 'last_frame')) ?? [];
  const usesFrames = frameRoles.length > 0;
  const explicitFirst = frameRoles.find(r => r.role === 'first_frame')?.url;
  const explicitLast = frameRoles.find(r => r.role === 'last_frame')?.url;
  const lastOnly = refs.length === 1 && Boolean(explicitLast) && !explicitFirst;
  if (lastOnly && def.mediaType === 'video' &&
    !['happywan/video', 'minimax-h3/text-to-video', 'kling-4.0/keyframe-to-video'].includes(def.id))
    throw new InvalidMediaParams(def.name + ' requires a first frame before the last frame');
  const resolvedFirst = explicitFirst || (explicitLast ? refs.find(u => u !== explicitLast) : refs[0]);
  const resolvedLast = explicitLast || (refs.length >= 2 ? refs.find(u => u !== resolvedFirst) : undefined);
  const frames = {
    ...(resolvedFirst && { first_frame_url: resolvedFirst }),
    ...(resolvedLast && { last_frame_url: resolvedLast }),
  };
  const endpoints = lastOnly ? { last_frame_url: explicitLast } : frames;
  const video = { prompt, duration, resolution, aspect_ratio };
  const art = { prompt, aspect_ratio, output_format: 'png' };
  function input() {
    switch (def.id) {
      case 'nano-banana-3':
      case 'nano-banana-2-1':
      case 'nano-banana-pro':
        return { ...art, resolution, ...(refs.length && { image_input: refs }) };
      case 'seedream/5-5':
      case 'seedream/5-flash':
        return { ...art, size: resolution, ...images };
      case 'gpt-image-2-6/flare':
      case 'gpt-image-2-6/economy':
        return { ...art, ...(refs.length && { input_urls: refs }),
          ...(def.id.endsWith('/flare') && { resolution, quality: 'medium' }) };
      case 'kling-4-0/image':
        return { prompt, aspect_ratio, resolution, ...images };
      case 'minimax-h3/image':
      case 'flux-3/klein':
        return { ...art, resolution, ...images };
      case 'flux-kontext-pro':
        return { ...art, model: 'flux-kontext-pro', enable_translation: true,
          ...(refs.length && { input_image: refs[0] }) };
      case 'grok-imagine-image-2-0':
        return { prompt, aspect_ratio, ...images };
      case 'qwen3/pro':
        return { prompt, image_size: aspect_ratio, resolution, output_format: 'png', ...images };
      case 'ideogram/v3-text-to-image': {
        const sizes: Record<string, string> = {
          '1:1': 'square_hd', '3:4': 'portrait_4_3', '9:16': 'portrait_16_9',
          '4:3': 'landscape_4_3', '16:9': 'landscape_16_9',
        };
        return { prompt, rendering_speed: resolution, image_size: sizes[aspect_ratio],
          ...(refs.length && { image_url: refs[0] }) };
      }
      case 'recraft/remove-background':
        return { image: refs[0] };
      case 'topaz/image-upscale':
        return { image_url: refs[0], upscale_factor: resolution[0] };
      case 'veo-3-1': {
        const reference = refs.length > 2 || (!usesFrames && refs.length > 0 && duration === 8);
        if (reference && duration !== 8) throw new InvalidMediaParams('Veo reference mode requires 8 seconds');
        return { ...video, model: 'veo3_lite', ...images, generation_type:
          reference ? 'REFERENCE_2_VIDEO' : refs.length ? 'FIRST_AND_LAST_FRAMES_2_VIDEO' : 'TEXT_2_VIDEO' };
      }
      case 'happywan/video':
      case 'wan/3-0-video':
      case 'google/gemini-omni-flash-1-2': {
        const omni = def.id === 'google/gemini-omni-flash-1-2';
        if (usesFrames) {
          if (refs.length > 2 || (omni && refs.length === 2 && duration! > 10))
            throw new InvalidMediaParams('Invalid first/last frame count or duration');
          return { ...video, ...endpoints };
        }
        return { ...video, ...(omni ? images : refs.length && { reference_image_urls: refs }) };
      }
      case 'kling-4.0/reference-to-video':
        return { ...video, ...images };
      case 'kling-4.0/keyframe-to-video': {
        if (!refs.length) return video;
        if (refs.length > duration! + 1) throw new InvalidMediaParams('Too many keyframes for this duration');
        const middle = explicitLast
          ? refs.filter(u => u !== resolvedFirst && u !== explicitLast)
          : refs.slice(1, -1);
        const endFrame = explicitLast || (refs.length > 1 ? refs.at(-1) : undefined);
        return {
          prompt,
          duration,
          resolution,
          ...endpoints,
          ...(middle.length && {
            keyframe_urls: middle,
            ...(endFrame && { last_frame_url: endFrame }),
          }),
        };
      }
      case 'kling-4.0/flash-keyframe-to-video':
        return refs.length ? { prompt, duration, resolution, ...frames } : video;
      case 'kling/v3-turbo':
        return { prompt, resolution, duration: String(duration), ...(refs.length ? images : { aspect_ratio }) };
      case 'kling-3.0-omni':
        return { ...video, audio: true, ...images, aspect_ratio: refs.length ? 'auto' : aspect_ratio };
      case 'minimax-h3/text-to-video':
        return refs.length ? { prompt, duration, resolution, ...endpoints } : video;
      case 'grok-imagine-video-1-5-preview':
        return { ...video, ...images };
      case 'ltx/2-5-fast':
        return { prompt, duration, resolution, fps: 24,
          ...(refs.length ? { image_url: refs[0] } : { aspect_ratio }) };
      case 'bytedance/seedance-v1-pro-fast':
        return { prompt, image_url: refs[0], duration: String(duration), resolution };
      case 'pixverse-v6-max/text-to-video':
        return { prompt, duration, quality: resolution, generate_audio_switch: false,
          ...(refs.length ? images : { aspect_ratio }) };
      default:
        throw new InvalidMediaParams('Unsupported Kie model');
    }
  }
  return {
    endpoint: KIE_BASE + '/jobs/createTask',
    body: { model, input: input(), ...(callBackUrl && { callBackUrl }) },
  };
}

export async function submitMediaTask(params: SubmitMediaParams) {
  const configs = await getRuntimeConfigs();
  const kieApiKey = configs.kie_api_key || process.env.KIE_API_KEY;
  if (!kieApiKey) {
    throw new Error('KIE_API_KEY is not configured in Admin Settings');
  }

  const def = findModel(params.model);
  if (!def) throw new InvalidMediaParams('Unknown model');
  if (configs['ops_pause_' + def.id] === '1') throw new Error('Model temporarily paused');
  const validRoleRefs = Array.isArray(params.referenceRoles)
    ? params.referenceRoles.filter(
        (r) => r && typeof r.url === 'string' && r.url.startsWith('http')
      )
    : [];

  // Order references intelligently for video keyframe models:
  // If first_frame is present: first_frame -> last_frame -> others.
  // If first_frame is absent but last_frame + other refs exist: other[0] (as first frame) -> last_frame -> rest.
  const firstRoleUrls = validRoleRefs.filter((r) => r.role === 'first_frame').map((r) => r.url);
  const lastRoleUrls = validRoleRefs.filter((r) => r.role === 'last_frame').map((r) => r.url);
  const otherRoleUrls = validRoleRefs
    .filter((r) => r.role !== 'first_frame' && r.role !== 'last_frame')
    .map((r) => r.url);
  const orderedRoleUrls =
    firstRoleUrls.length > 0
      ? [...firstRoleUrls, ...lastRoleUrls, ...otherRoleUrls]
      : lastRoleUrls.length > 0 && otherRoleUrls.length > 0
        ? [otherRoleUrls[0], ...lastRoleUrls, ...otherRoleUrls.slice(1)]
        : [...lastRoleUrls, ...otherRoleUrls];

  const refs = Array.from(
    new Set([
      ...orderedRoleUrls,
      ...(params.referenceImageUrls || []).filter((u) => u.startsWith('http')),
    ])
  );

  if (!def.supportsTextToMedia && refs.length === 0) {
    throw new InvalidMediaParams(`${def.name} requires a reference photo uploaded to the board first.`);
  }

  const usesFrames = validRoleRefs.some(r => r.role === 'first_frame' || r.role === 'last_frame');
  const norm = normalizeMediaParams(def.id, { ...params, referenceCount: refs.length, usesFrames });
  if (params.resolution && norm.resolution.toLowerCase() !== params.resolution.toLowerCase()) {
    throw new InvalidMediaParams(def.name + ' supports ' + def.resolutions.join(', '));
  }
  if (params.durationSec && def.mediaType === 'video' && norm.durationSec !== params.durationSec) {
    throw new InvalidMediaParams(def.name + ' does not support this duration with the selected settings');
  }
  const aspectRatio = norm.aspectRatio;
  const resolution = norm.resolution;
  const durationSec = norm.durationSec;
  const costCredits = norm.credits;

  const normalizedParams: SubmitMediaParams = {
    ...params,
    referenceRoles: validRoleRefs,
    model: def.id,
    aspectRatio,
    resolution,
    durationSec,
  };

  const internalTaskId = crypto.randomUUID();
  const callBackUrl = await buildKieCallbackUrl(internalTaskId);
  const { endpoint, body } = buildKiePayload(def, normalizedParams, refs, callBackUrl);
  const db = getDb();
  await db.transaction(async (tx) => {
    const debit = await consumeUserCredits({
      userId: params.userId,
      userEmail: params.userEmail,
      amount: costCredits,
      scene: `v3_${def.mediaType}_generation`,
      description: `V3 ${def.name} (${resolution}${durationSec ? ` · ${durationSec}s` : ''})`,
      metadata: {
        model: def.id,
        mediaType: def.mediaType,
        aspectRatio,
        resolution,
        durationSec,
        sessionId: params.sessionId,
      },
    }, tx);

    if (params.sessionId && params.cardId?.startsWith('direct-')) {
      await tx.insert(v3CreativeSession).values({
        id: params.sessionId, userId: params.userId, vertical: 'direct',
        title: (params.title || params.prompt).slice(0, 80),
      }).onConflictDoNothing();
    }
    await tx.insert(aiTask).values({
      id: internalTaskId,
      userId: params.userId,
      mediaType: def.mediaType,
      provider: 'kie',
      model: def.id,
      prompt: params.prompt,
      options: JSON.stringify({
        aspectRatio,
        resolution,
        durationSec,
        protocol: def.protocol,
        referenceImageUrls: refs,
        referenceRoles: validRoleRefs.length > 0 ? validRoleRefs : undefined,
        sessionId: params.sessionId || undefined,
        cardId: params.cardId || undefined,
        title: params.title ? params.title.slice(0, 100) : undefined,
        favorite: false,
      }),
      status: 'pending',
      costCredits,
      scene: 'v3-studio',
      creditId: debit.creditId,
      originalPrompt: params.prompt,
      inputImageUrls: refs.length > 0 ? JSON.stringify(refs) : null,
    });
  });

  const startedAt = Date.now();
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${kieApiKey}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });

    const json = (await res.json().catch(() => ({}))) as {
      code?: number;
      msg?: string;
      message?: string;
      data?: { taskId?: string; task_id?: string };
    };

    const providerTaskId = json.data?.taskId || json.data?.task_id;
    if (!res.ok || (json.code && json.code !== 200) || !providerTaskId) {
      throw new Error(json.msg || json.message || `Kie createTask HTTP ${res.status}`);
    }

    await db
      .update(aiTask)
      .set({
        taskId: providerTaskId,
        status: 'processing',
        taskInfo: JSON.stringify({
          protocol: def.protocol,
          endpoint,
          callbackEnabled: Boolean(callBackUrl),
        }),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(aiTask.id, internalTaskId),
          inArray(aiTask.status, ['pending', 'processing'])
        )
      );

    return {
      internalTaskId,
      providerTaskId,
      model: def.id,
      modelName: def.name,
      mediaType: def.mediaType as MediaType,
      aspectRatio,
      resolution,
      durationSec,
      costCredits,
      status: 'pending' as const,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Kie submission failed';
    const shouldRefund = await failAndRefund(internalTaskId, errMsg);

    await logSystemEvent({
      level: 'error',
      source: 'kie-media-engine',
      route: endpoint,
      latencyMs: Date.now() - startedAt,
      message: `${def.id} failed: ${errMsg}`,
      userId: params.userId,
      meta: {
        model: def.id,
        mediaType: def.mediaType,
        refundedCredits: shouldRefund ? costCredits : 0,
      },
    });

    throw err;
  }
}

export function extractResultUrlsFromRecord(data: Record<string, unknown>): string[] {
  const candidates: unknown[] = [
    data.resultJson,
    data.result_json,
    data.resultUrls,
    data.result_urls,
    data.video_url,
    data.videoUrl,
    data.image_url,
    data.imageUrl,
    (data.response as Record<string, unknown> | undefined)?.resultUrls,
    (data.response as Record<string, unknown> | undefined)?.result_urls,
    (data.response as Record<string, unknown> | undefined)?.resultImageUrl,
    (data.info as Record<string, unknown> | undefined)?.resultUrls,
    (data.info as Record<string, unknown> | undefined)?.result_urls,
    (data.info as Record<string, unknown> | undefined)?.resultImageUrl,
    (data.info as Record<string, unknown> | undefined)?.originImageUrl,
    (data.videoInfo as Record<string, unknown> | undefined)?.videoUrl,
    (data.videoInfo as Record<string, unknown> | undefined)?.video_url,
  ];

  const found: string[] = [];
  const collect = (val: unknown) => {
    if (!val) return;
    if (typeof val === 'string') {
      if (val.startsWith('http')) {
        found.push(val);
      } else if (val.trim().startsWith('{') || val.trim().startsWith('[')) {
        try {
          collect(JSON.parse(val));
        } catch {
          // ignore
        }
      }
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) collect(item);
      return;
    }
    if (typeof val === 'object') {
      const rec = val as Record<string, unknown>;
      for (const k of [
        'data',
        'resultUrls',
        'result_urls',
        'images',
        'videos',
        'url',
        'videoUrl',
        'video_url',
        'imageUrl',
        'resultImageUrl',
      ]) {
        if (rec[k]) collect(rec[k]);
      }
    }
  };

  for (const c of candidates) collect(c);
  return Array.from(new Set(found));
}

export async function appendSessionAsset(
  tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],
  sessionId: string, userId: string, asset: SessionGeneratedAsset
) {
  const owner = and(eq(v3CreativeSession.id, sessionId), eq(v3CreativeSession.userId, userId));
  const [row] = await tx.select({ assets: v3CreativeSession.generatedAssetsJson })
    .from(v3CreativeSession).where(owner).for('update');
  if (!row || row.assets.some(a => a.taskId === asset.taskId)) return;
  await tx.update(v3CreativeSession).set({
    generatedAssetsJson: [asset, ...row.assets.filter(a => !isExpired(a))].slice(0, 24),
    updatedAt: new Date(),
  }).where(owner);
}

class MediaPersistenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MediaPersistenceError';
  }
}

type StoredMedia = { expiresAt?: string; finalUrls: string[] };
const transfers = new Map<string, Promise<StoredMedia>>();

// Coalesce webhook and browser polls. Share the global videoQueue so only one large video
// is buffered/encoded at a time on the 900 MB Docker instance.
function storeTaskMedia(task: typeof aiTask.$inferSelect, mediaType: MediaType, urls: string[]) {
  const active = transfers.get(task.id);
  if (active) return active;
  async function copy() {
    const expiresAt = mediaType === 'video' ? await videoExpiry(task.userId) : undefined;
    const prefix = expiresAt ? 'v3/retained/' + Date.parse(expiresAt) : 'v3/generated';
    const opts = safeJsonParse<{ aspectRatio?: string; resolution?: string }>(task.options, {});
    const prepare = task.model === 'bytedance/seedance-v1-pro-fast' && opts.aspectRatio
      ? (body: Buffer) => fitSeedanceVideo(body, opts.aspectRatio!, opts.resolution ?? '720p')
      : undefined;
    const finalUrls: string[] = [];
    for (const url of urls.slice(0, 2)) {
      finalUrls.push(await mirrorRemoteMediaToR2(url, mediaType, prefix, task.id + '-' + finalUrls.length, prepare));
    }
    return { expiresAt, finalUrls };
  }
  const job = mediaType === 'video' ? withVideoQueue(copy) : copy();
  const result = job.finally(() => transfers.delete(task.id));
  transfers.set(task.id, result);
  return result;
}

async function finalizeMediaTaskFromRecord(params: {
  task: typeof aiTask.$inferSelect;
  data: Record<string, unknown>;
  topCode?: number;
  topMsg?: string;
  source: 'kie-webhook' | 'kie-poll';
  routeLabel: string;
  sessionId?: string;
}) {
  const { task, data, topCode, topMsg, source, routeLabel } = params;
  const db = getDb();
  const mediaType: MediaType = task.mediaType === 'video' ? 'video' : 'image';

  if (task.status === 'completed' || task.status === 'failed') return finalResult(task);

  const parsedOptions = safeJsonParse<Record<string, unknown>>(task.options, {});
  const effectiveSessionId = typeof parsedOptions.sessionId === 'string'
    ? parsedOptions.sessionId : params.sessionId;

  const rawUrls = extractResultUrlsFromRecord(data);
  const rawState = String(data.state || data.status || '').toLowerCase();
  const successFlag =
    data.successFlag !== undefined ? Number(data.successFlag) : NaN;

  const isFailed =
    rawState === 'fail' ||
    rawState === 'failed' ||
    rawState === 'generate_failed' ||
    rawState === 'create_task_failed' ||
    successFlag === 2 ||
    successFlag === 3 ||
    (source === 'kie-webhook' && typeof topCode === 'number' && topCode !== 200 && rawUrls.length === 0);

  const isSuccess =
    !isFailed &&
    (rawState === 'success' ||
      rawState === 'completed' ||
      successFlag === 1 ||
      (source === 'kie-webhook' &&
        (topCode === 200 || topCode === undefined) &&
        rawUrls.length > 0));

  if (isSuccess && rawUrls.length > 0) {
    let stored: StoredMedia;
    try {
      stored = await storeTaskMedia(task, mediaType, rawUrls);
    } catch (err) {
      throw new MediaPersistenceError(
        err instanceof Error ? err.message : 'Failed to persist completed media to R2'
      );
    }
    const { expiresAt, finalUrls } = stored;

    const concurrent = await db.transaction(async (db) => {
      // Atomic transition: ONLY the winner (webhook OR poll) finalizes & appends session assets
      const updated = await db
        .update(aiTask)
        .set({
          status: 'completed',
          taskResult: JSON.stringify({
            mediaUrls: finalUrls,
            imageUrls: finalUrls,
            expiresAt,
            settledBy: source,
            raw: data,
          }),
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(aiTask.id, task.id),
            inArray(aiTask.status, ['pending', 'processing'])
          )
        )
        .returning({ id: aiTask.id });

      if (updated.length === 0) {
        // Another concurrent worker (webhook or poll) already finalized this task; return its canonical state
        const fresh = await db
          .select()
          .from(aiTask)
          .where(eq(aiTask.id, task.id))
          .limit(1);
        return finalResult(fresh[0]);
      }

      if (effectiveSessionId && finalUrls[0]) {
        await appendSessionAsset(db, effectiveSessionId, task.userId, {
          id: crypto.randomUUID(),
          taskId: task.id,
          expiresAt,
          imageUrl: finalUrls[0],
          prompt: task.prompt,
          model: task.model,
          aspectRatio:
            typeof parsedOptions.aspectRatio === 'string'
              ? parsedOptions.aspectRatio
              : '16:9',
          createdAt: new Date().toISOString(),
        });
      }

    });
    if (concurrent) return concurrent;

    if (source === 'kie-webhook') {
      await logSystemEvent({
        level: 'info',
        source,
        route: routeLabel,
        statusCode: 200,
        message: `${task.model} completed via Kie webhook`,
        userId: task.userId,
        meta: { internalTaskId: task.id, mediaType, urlsCount: finalUrls.length },
      });
    }

    return {
      internalTaskId: task.id,
      status: 'completed',
      mediaType,
      imageUrls: finalUrls,
      mediaUrls: finalUrls,
      errorMessage: null,
      model: task.model,
      costCredits: task.costCredits,
    };
  }

  if (isFailed) {
    const errMsg = String(
      data.failMsg ||
        data.errorMessage ||
        topMsg ||
        'Upstream generation failed'
    );

    const won = await failAndRefund(task.id, errMsg);
    if (!won) return readFinalResult(task.id);
    if (task.costCredits > 0) {
      await logSystemEvent({
        level: 'error',
        source,
        route: routeLabel,
        message: `${task.model} render failed: ${errMsg}`,
        userId: task.userId,
        meta: {
          internalTaskId: task.id,
          refundedCredits: task.costCredits,
          settledBy: source,
        },
      });
    }

    return {
      internalTaskId: task.id,
      status: 'failed',
      mediaType,
      imageUrls: [],
      mediaUrls: [],
      errorMessage: errMsg,
      model: task.model,
      costCredits: task.costCredits,
    };
  }

  return {
    internalTaskId: task.id,
    status: 'processing',
    errorMessage: null,
    mediaType,
    imageUrls: [],
    mediaUrls: [],
    model: task.model,
    costCredits: task.costCredits,
  };
}

export async function handleKieWebhook(params: {
  internalTaskId: string;
  payload: Record<string, unknown>;
}) {
  const db = getDb();
  const rows = await db
    .select()
    .from(aiTask)
    .where(eq(aiTask.id, params.internalTaskId))
    .limit(1);

  const task = rows[0];
  if (!task) {
    return { found: false as const };
  }

  const rawData =
    params.payload.data && typeof params.payload.data === 'object'
      ? (params.payload.data as Record<string, unknown>)
      : params.payload;
  const topCode =
    typeof params.payload.code === 'number' ? params.payload.code : undefined;
  const topMsg =
    typeof params.payload.msg === 'string'
      ? params.payload.msg
      : typeof params.payload.message === 'string'
        ? params.payload.message
        : undefined;

  await record('callback', task.id, task.userId, {code:topCode});
  const result = await finalizeMediaTaskFromRecord({
    task,
    data: rawData,
    topCode,
    topMsg,
    source: 'kie-webhook',
    routeLabel: '/api/webhooks/kie',
  });

  return { found: true as const, result };
}

export async function pollMediaTask(internalTaskId: string, sessionId?: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(aiTask)
    .where(eq(aiTask.id, internalTaskId))
    .limit(1);

  const task = rows[0];
  if (!task) return null;

  const mediaType: MediaType = task.mediaType === 'video' ? 'video' : 'image';

  if (task.status === 'completed' || task.status === 'failed') return finalResult(task);

  // Always make one final upstream check before settling an overdue task.
  const overdue = task.scene === 'v3-studio' && task.provider === 'kie' && taskTimedOut(task);
  let persistenceTransientError = false;
  const result = await queryProvider(task, mediaType, sessionId).catch(error => {
    if (error instanceof MediaPersistenceError) {
      persistenceTransientError = true;
      return {
        internalTaskId: task.id,
        status: 'processing',
        mediaType,
        imageUrls: [] as string[],
        mediaUrls: [] as string[],
        model: task.model,
        costCredits: task.costCredits,
        errorMessage: null,
      };
    }
    if (!overdue) throw error;
    return null;
  });
  if (result && (persistenceTransientError || !overdue || result.status !== 'processing')) return result;
  await failAndRefund(task.id, 'Generation timeout');
  return readFinalResult(task.id);
}

export function taskTimedOut(task: { mediaType: string; createdAt: Date }, now = Date.now()) {
  return now - task.createdAt.getTime() >= (task.mediaType === 'video' ? 120 : 30) * 60_000;
}

async function readFinalResult(id: string) {
  const [row] = await getDb().select().from(aiTask).where(eq(aiTask.id, id));
  return finalResult(row);
}

function finalResult(row: typeof aiTask.$inferSelect) {
  const result = safeJsonParse<{ expiresAt?: string; mediaUrls?: string[]; imageUrls?: string[] }>(row.taskResult, {});
  const urls = isExpired(result) ? [] : result.mediaUrls || result.imageUrls || [];
  return { internalTaskId: row.id, mediaType: row.mediaType as MediaType, status: row.status,
    imageUrls: urls, mediaUrls: urls, model: row.model, costCredits: row.costCredits, errorMessage: row.errorMessage };
}

async function queryProvider(task: typeof aiTask.$inferSelect, mediaType: MediaType, sessionId?: string) {
  const pending = { internalTaskId: task.id, status: 'processing', mediaType,
    imageUrls: [] as string[], mediaUrls: [] as string[], model: task.model,
    costCredits: task.costCredits, errorMessage: null };
  if (!task.taskId) {
    return pending;
  }

  const configs = await getRuntimeConfigs();
  const kieApiKey = configs.kie_api_key || process.env.KIE_API_KEY;
  if (!kieApiKey) {
    return pending;
  }

  const parsedOptions = safeJsonParse<Record<string, unknown>>(task.options, {});
  const protocol = (parsedOptions.protocol || getModelDefinition(task.model).protocol) as string;

  let queryUrl = `${KIE_BASE}/jobs/recordInfo?taskId=${encodeURIComponent(task.taskId)}`;
  if (protocol === 'veo') {
    queryUrl = `${KIE_BASE}/veo/record-info?taskId=${encodeURIComponent(task.taskId)}`;
  } else if (protocol === 'runway') {
    queryUrl = `${KIE_BASE}/runway/record-detail?taskId=${encodeURIComponent(task.taskId)}`;
  } else if (protocol === 'flux-kontext') {
    queryUrl = `${KIE_BASE}/flux/kontext/record-info?taskId=${encodeURIComponent(task.taskId)}`;
  } else if (protocol === 'gpt4o') {
    queryUrl = `${KIE_BASE}/gpt4o-image/record-info?taskId=${encodeURIComponent(task.taskId)}`;
  }

  let json: {
    code?: number;
    msg?: string;
    data?: Record<string, unknown>;
  } = {};
  try {
    const res = await fetch(queryUrl, {
      headers: { Authorization: `Bearer ${kieApiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      return pending;
    }
    json = (await res.json()) as typeof json;
  } catch {
    return pending;
  }

  const data = json.data;
  if (!data) {
    return pending;
  }

  return finalizeMediaTaskFromRecord({
    task,
    data,
    topCode: json.code,
    topMsg: json.msg,
    source: 'kie-poll',
    routeLabel: queryUrl,
    sessionId,
  });
}
