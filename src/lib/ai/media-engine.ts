import crypto from 'crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { aiTask, v3CreativeSession } from '@/lib/db/schema';
import { consumeUserCredits, grantUserCredits } from '@/lib/billing/credits';
import { mirrorRemoteMediaToR2 } from '@/lib/storage/r2';
import { logSystemEvent } from '@/lib/telemetry';
import {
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

function buildKiePayload(
  def: ModelDefinition,
  params: SubmitMediaParams,
  refs: string[],
  callBackUrl?: string
): { endpoint: string; body: Record<string, unknown> } {
  const aspectRatio = params.aspectRatio || def.defaultAspectRatio;
  const resolution = params.resolution || def.defaultResolution;
  const duration = params.durationSec || def.defaultDurationSec || 5;
  const hasRefs = refs.length > 0;
  const cbField = callBackUrl ? { callBackUrl } : {};

  // Flux Kontext uses its dedicated Kie endpoint
  if (def.protocol === 'flux-kontext') {
    return {
      endpoint: `${KIE_BASE}/flux/kontext/generate`,
      body: {
        prompt: params.prompt,
        model: def.apiModelT2M || 'flux-kontext-pro',
        aspectRatio,
        outputFormat: 'png',
        enableTranslation: true,
        ...(hasRefs ? { inputImage: refs[0] } : {}),
        ...cbField,
      },
    };
  }

  // All modern Kie.ai models run on unified POST /api/v1/jobs/createTask
  const apiModel =
    hasRefs && def.apiModelI2M ? def.apiModelI2M : def.apiModelT2M || def.id;

  const input: Record<string, unknown> = {
    prompt: params.prompt,
  };

  // --- Model-specific verified Kie.ai JSON schemas ---
  if (def.id === 'veo-3-1') {
    // Veo 3.1 Lite (veo3_fast & veo3 discontinued 2026-12-09)
    const allowedDur = [4, 6, 8].includes(duration) ? duration : 8;
    const veoRes = ['720p', '1080p', '4k'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '720p';
    input.model = 'veo3_lite';
    input.aspect_ratio = aspectRatio === '9:16' ? '9:16' : '16:9';
    input.resolution = veoRes;
    input.duration = allowedDur;
    input.generation_type = hasRefs
      ? 'FIRST_AND_LAST_FRAMES_2_VIDEO'
      : 'TEXT_2_VIDEO';
    input.enable_translation = true;
    if (hasRefs) {
      input.image_urls = refs.slice(0, 2);
    }
  } else if (def.id === 'nano-banana-3' || def.id === 'nano-banana-2-1' || def.id === 'nano-banana-pro') {
    input.aspect_ratio = aspectRatio;
    input.resolution = resolution.toUpperCase();
    input.output_format = 'png';
    if (def.id === 'nano-banana-3') {
      input.background = 'auto';
      input.image_input = hasRefs ? refs.slice(0, 14) : [];
    } else if (hasRefs) {
      input.image_input = refs.slice(0, 8);
    }
  } else if (def.id === 'seedream/5-5') {
    const validRatio = ['1:1', '4:3', '3:4', '16:9', '9:16', '2:3', '3:2', '21:9'].includes(aspectRatio)
      ? aspectRatio
      : '3:4';
    input.aspect_ratio = validRatio;
    input.size = ['1K', '1.5K', '2K', '3K'].includes(resolution.toUpperCase())
      ? resolution.toUpperCase()
      : '2K';
    input.output_format = 'png';
    input.background = 'auto';
    if (hasRefs) {
      input.image_urls = refs.slice(0, 10);
    }
  } else if (def.id === 'gpt-image-2-6/flare') {
    input.aspect_ratio = aspectRatio;
    input.resolution = ['1K', '2K', '4K'].includes(resolution.toUpperCase())
      ? resolution.toUpperCase()
      : '2K';
    input.quality = 'medium';
    input.background = 'auto';
    input.output_format = 'png';
    if (hasRefs) {
      input.input_urls = refs.slice(0, 16);
    }
  } else if (def.id === 'gpt-image-2-6/economy') {
    const ecoRatio = ['1:1', '16:9', '9:16', '3:2', '2:3', '21:9', '4:3'].includes(aspectRatio)
      ? aspectRatio
      : 'auto';
    input.aspect_ratio = ecoRatio;
    input.background = 'auto';
    input.output_format = 'png';
    if (hasRefs) {
      input.input_urls = refs.slice(0, 16);
    }
  } else if (def.id === 'kling-4-0/image') {
    input.aspect_ratio = aspectRatio;
    input.resolution = ['2k', '4k', '8k'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '2k';
    input.mode = 'default';
    input.count = 1;
    if (hasRefs) {
      input.image_urls = refs.slice(0, 10);
    }
  } else if (def.id === 'grok-imagine-image-2-0') {
    const grokRatio = ['1:1', '2:3', '3:2', '16:9', '9:16'].includes(aspectRatio)
      ? aspectRatio
      : '16:9';
    input.aspect_ratio = grokRatio;
    if (hasRefs) {
      input.image_urls = refs.slice(0, 5);
    }
  } else if (def.id === 'qwen3/pro') {
    const qwenSize = ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9'].includes(aspectRatio)
      ? aspectRatio
      : '3:4';
    input.image_size = qwenSize;
    input.resolution = resolution.toUpperCase() === '1K' ? '1K' : '2K';
    input.output_format = 'png';
    input.prompt_extend = true;
    if (hasRefs) {
      input.image_urls = refs.slice(0, 3);
    }
  } else if (def.id === 'happywan/video') {
    const hwRes = ['480P', '720P', '1080P'].includes(resolution.toUpperCase())
      ? resolution.toUpperCase()
      : '1080P';
    input.resolution = hwRes;
    input.aspect_ratio = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(aspectRatio)
      ? aspectRatio
      : 'adaptive';
    input.duration = Math.max(2, Math.min(45, Math.round(duration)));
    input.audio = true;
    input.output_format = 'mp4';
    if (hasRefs) {
      // first_frame_url/last_frame_url are mutually exclusive with reference_image_urls
      const hasFirstRole = params.referenceRoles?.some(
        (r) => r.role === 'first_frame' || r.role === 'last_frame'
      );
      if (hasFirstRole || refs.length <= 2) {
        input.first_frame_url = refs[0];
        if (refs[1]) input.last_frame_url = refs[1];
      } else {
        input.reference_image_urls = refs.slice(0, 10);
      }
    }
  } else if (def.id === 'kling-4.0/keyframe-to-video') {
    input.duration = Math.max(3, Math.min(30, Math.round(duration)));
    input.resolution = ['720p', '1080p', '4k'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '1080p';
    input.dynamic_range = 'sdr';
    input.aspect_ratio = aspectRatio;
    if (hasRefs) {
      input.first_frame_url = refs[0];
      if (refs[1]) input.last_frame_url = refs[1];
    }
  } else if (def.id === 'kling-4.0/reference-to-video') {
    input.duration = Math.max(3, Math.min(30, Math.round(duration)));
    input.resolution = ['720p', '1080p', '4k'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '1080p';
    input.dynamic_range = 'sdr';
    input.aspect_ratio = aspectRatio;
    if (hasRefs) {
      input.image_urls = refs.slice(0, 10);
    }
  } else if (def.id === 'kling-3.0-omni') {
    input.duration = Math.max(3, Math.min(15, Math.round(duration)));
    input.resolution = ['720p', '1080p', '4k'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '1080p';
    input.audio = true;
    if (hasRefs) {
      input.image_urls = refs.slice(0, 2);
      input.aspect_ratio = 'auto';
    } else {
      input.aspect_ratio = ['16:9', '9:16', '1:1'].includes(aspectRatio)
        ? aspectRatio
        : '16:9';
    }
  } else if (def.id === 'google/gemini-omni-flash-1-2') {
    input.duration = Math.max(3, Math.min(15, Math.round(duration)));
    input.resolution = ['360p', '720p', '1080p', '4k'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '720p';
    input.aspect_ratio = aspectRatio === '9:16' ? '9:16' : '16:9';
    if (hasRefs) {
      const hasFirstRole = params.referenceRoles?.some(
        (r) => r.role === 'first_frame' || r.role === 'last_frame'
      );
      if (hasFirstRole) {
        input.first_frame_url = refs[0];
        if (refs[1]) {
          input.last_frame_url = refs[1];
          input.duration = Math.min(10, Number(input.duration));
        }
      } else {
        input.image_urls = refs.slice(0, 6);
      }
    }
  } else if (def.id === 'grok-imagine-video-1-5-preview') {
    input.duration = Math.max(1, Math.min(15, Math.round(duration)));
    input.resolution = ['480p', '720p', '1080p'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '720p';
    input.aspect_ratio = aspectRatio;
    input.enable_audio = true;
    if (hasRefs) {
      input.image_urls = [refs[0]];
    }
  } else if (def.id === 'ltx/2-5-fast') {
    const ltxRes = ['720p', '1080p', '1440p'].includes(resolution.toLowerCase())
      ? resolution.toLowerCase()
      : '1080p';
    const maxDur = ltxRes === '1440p' ? 10 : 20;
    const validDurs = [6, 8, 10, 12, 14, 16, 18, 20].filter((d) => d <= maxDur);
    const chosenDur = validDurs.includes(duration)
      ? duration
      : validDurs[validDurs.length - 1];
    input.resolution = ltxRes;
    input.duration = chosenDur;
    input.fps = 24;
    if (hasRefs) {
      input.image_url = refs[0];
    } else {
      input.aspect_ratio = ['16:9', '9:16', '1:1', '3:2', '2:3'].includes(aspectRatio)
        ? aspectRatio
        : '16:9';
    }
  } else if (def.mediaType === 'image') {
    // Remaining standard image jobs (flux-3/klein, ideogram, recraft, topaz)
    input.aspect_ratio = aspectRatio;
    if (def.id.startsWith('flux-')) {
      input.resolution = resolution.toUpperCase();
      input.output_format = 'png';
    }
    if (def.id === 'topaz/image-upscale') {
      input.upscale_factor = resolution.toUpperCase() === '4K' ? '4' : '2';
    }
    if (hasRefs && def.supportsImageToMedia) {
      if (def.id === 'recraft/remove-background' || def.id === 'topaz/image-upscale') {
        input.image = refs[0];
        input.image_url = refs[0];
      } else {
        input.image_input = refs;
        input.image_urls = refs;
      }
    }
  } else {
    // Remaining standard video jobs (wan/3-0-video, minimax-h3, seedance-v1-pro-fast, pixverse-v6-max)
    input.aspect_ratio = aspectRatio;
    input.resolution = resolution.toLowerCase();
    input.duration = String(duration);
    if (hasRefs && def.supportsImageToMedia) {
      input.image_urls = refs;
      input.image_url = refs[0];
    }
  }

  return {
    endpoint: `${KIE_BASE}/jobs/createTask`,
    body: {
      model: apiModel,
      ...cbField,
      input,
    },
  };
}

export async function submitMediaTask(params: SubmitMediaParams) {
  const configs = await getRuntimeConfigs();
  const kieApiKey = configs.kie_api_key || process.env.KIE_API_KEY;
  if (!kieApiKey) {
    throw new Error('KIE_API_KEY is not configured in Admin Settings');
  }

  const norm = normalizeMediaParams(params.model, {
    aspectRatio: params.aspectRatio,
    resolution: params.resolution,
    durationSec: params.durationSec,
  });
  const def = norm.def;
  const validRoleRefs = Array.isArray(params.referenceRoles)
    ? params.referenceRoles.filter(
        (r) => r && typeof r.url === 'string' && r.url.startsWith('http')
      )
    : [];

  // Order references intelligently for video keyframe models (first_frame -> last_frame -> others)
  const orderedRoleUrls =
    validRoleRefs.length > 0
      ? [
          ...validRoleRefs.filter((r) => r.role === 'first_frame').map((r) => r.url),
          ...validRoleRefs.filter((r) => r.role === 'last_frame').map((r) => r.url),
          ...validRoleRefs
            .filter((r) => r.role !== 'first_frame' && r.role !== 'last_frame')
            .map((r) => r.url),
        ]
      : [];

  const refs = Array.from(
    new Set([
      ...orderedRoleUrls,
      ...(params.referenceImageUrls || []).filter((u) => u.startsWith('http')),
    ])
  );

  if (!def.supportsTextToMedia && refs.length === 0) {
    throw new Error(`${def.name} requires a reference photo uploaded to the board first.`);
  }

  const aspectRatio = norm.aspectRatio;
  const resolution = norm.resolution;
  const durationSec = norm.durationSec;
  const costCredits = norm.credits;

  const normalizedParams: SubmitMediaParams = {
    ...params,
    model: def.id,
    aspectRatio,
    resolution,
    durationSec,
  };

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
  });

  const internalTaskId = crypto.randomUUID();
  const db = getDb();
  let taskInserted = false;
  let endpoint = `${KIE_BASE}/jobs/createTask`;
  const startedAt = Date.now();

  try {
    await db.insert(aiTask).values({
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
    taskInserted = true;

    const callBackUrl = await buildKieCallbackUrl(internalTaskId);
    const built = buildKiePayload(def, normalizedParams, refs, callBackUrl);
    endpoint = built.endpoint;
    const body = built.body;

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
    let shouldRefund = !taskInserted;

    if (taskInserted) {
      // Atomic status guard prevents double-refund if Kie webhook already settled this task
      const claimedFail = await db
        .update(aiTask)
        .set({
          status: 'failed',
          errorMessage: errMsg,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(aiTask.id, internalTaskId),
            inArray(aiTask.status, ['pending', 'processing'])
          )
        )
        .returning({ id: aiTask.id });
      shouldRefund = claimedFail.length > 0;
    }

    if (shouldRefund) {
      await grantUserCredits({
        userId: params.userId,
        userEmail: params.userEmail,
        amount: costCredits,
        validDays: 90,
        scene: 'refund',
        description: `Auto-refund for failed ${def.name} task (${internalTaskId.slice(0, 8)})`,
      });
    }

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

function extractResultUrlsFromRecord(data: Record<string, unknown>): string[] {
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

  // Fast exit if already finalized
  if (task.status === 'completed' || task.status === 'failed') {
    const parsed = safeJsonParse<{ mediaUrls?: string[]; imageUrls?: string[] }>(
      task.taskResult,
      {}
    );
    const urls: string[] = parsed.mediaUrls || parsed.imageUrls || [];
    return {
      internalTaskId: task.id,
      status: task.status,
      mediaType,
      imageUrls: urls,
      mediaUrls: urls,
      errorMessage: task.errorMessage,
      model: task.model,
      costCredits: task.costCredits,
    };
  }

  let parsedOptions: Record<string, unknown> = {};
  if (task.options) {
    try {
      parsedOptions = JSON.parse(task.options) as Record<string, unknown>;
    } catch {
      parsedOptions = {};
    }
  }
  const effectiveSessionId =
    params.sessionId ||
    (typeof parsedOptions.sessionId === 'string'
      ? parsedOptions.sessionId
      : undefined);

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
    (typeof topCode === 'number' && topCode !== 200 && rawUrls.length === 0);

  const isSuccess =
    !isFailed &&
    (rawState === 'success' ||
      rawState === 'completed' ||
      successFlag === 1 ||
      (source === 'kie-webhook' &&
        (topCode === 200 || topCode === undefined) &&
        rawUrls.length > 0));

  if (isSuccess && rawUrls.length > 0) {
    // Mirror images & <=45MB videos permanently to R2 so Kie temporary links never expire
    const finalUrls = await Promise.all(
      rawUrls
        .slice(0, 2)
        .map((u) => mirrorRemoteMediaToR2(u, mediaType))
    );

    // Atomic transition: ONLY the winner (webhook OR poll) finalizes & appends session assets
    const updated = await db
      .update(aiTask)
      .set({
        status: 'completed',
        taskResult: JSON.stringify({
          mediaUrls: finalUrls,
          imageUrls: finalUrls,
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
      const row = fresh[0];
      const parsed = safeJsonParse<{ mediaUrls?: string[]; imageUrls?: string[] }>(
        row?.taskResult,
        {}
      );
      const urls: string[] = parsed.mediaUrls || parsed.imageUrls || finalUrls;
      return {
        internalTaskId: task.id,
        status: row?.status || 'completed',
        mediaType,
        imageUrls: urls,
        mediaUrls: urls,
        errorMessage: row?.errorMessage,
        model: task.model,
        costCredits: task.costCredits,
      };
    }

    if (effectiveSessionId && finalUrls[0]) {
      // Ownership filter prevents cross-user asset injection into another user's board
      const existing = await db
        .select({ generatedAssetsJson: v3CreativeSession.generatedAssetsJson })
        .from(v3CreativeSession)
        .where(
          and(
            eq(v3CreativeSession.id, effectiveSessionId),
            eq(v3CreativeSession.userId, task.userId)
          )
        )
        .limit(1);
      if (existing[0]) {
        const assets = existing[0].generatedAssetsJson || [];
        if (!assets.some((a) => a.taskId === task.id)) {
          assets.unshift({
            id: crypto.randomUUID(),
            taskId: task.id,
            imageUrl: finalUrls[0],
            prompt: task.prompt,
            model: task.model,
            aspectRatio:
              typeof parsedOptions.aspectRatio === 'string'
                ? parsedOptions.aspectRatio
                : '16:9',
            createdAt: new Date().toISOString(),
          });
          await db
            .update(v3CreativeSession)
            .set({
              generatedAssetsJson: assets.slice(0, 24),
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(v3CreativeSession.id, effectiveSessionId),
                eq(v3CreativeSession.userId, task.userId)
              )
            );
        }
      }
    }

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

    // Atomic lock: ONLY the single winner that flips status -> 'failed' issues the refund!
    const updated = await db
      .update(aiTask)
      .set({ status: 'failed', errorMessage: errMsg, updatedAt: new Date() })
      .where(
        and(
          eq(aiTask.id, task.id),
          inArray(aiTask.status, ['pending', 'processing'])
        )
      )
      .returning({ id: aiTask.id });

    if (updated.length > 0 && task.costCredits > 0) {
      await grantUserCredits({
        userId: task.userId,
        amount: task.costCredits,
        validDays: 90,
        scene: 'refund',
        description: `Auto-refund for failed ${task.model} task (${task.id.slice(0, 8)})`,
      });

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

  if (task.status === 'completed' || task.status === 'failed') {
    const parsed = safeJsonParse<{ mediaUrls?: string[]; imageUrls?: string[] }>(
      task.taskResult,
      {}
    );
    const urls: string[] = parsed.mediaUrls || parsed.imageUrls || [];
    return {
      internalTaskId: task.id,
      status: task.status,
      mediaType,
      imageUrls: urls,
      mediaUrls: urls,
      errorMessage: task.errorMessage,
      model: task.model,
      costCredits: task.costCredits,
    };
  }

  if (!task.taskId) {
    return {
      internalTaskId: task.id,
      status: 'processing',
      mediaType,
      imageUrls: [],
      mediaUrls: [],
      model: task.model,
      costCredits: task.costCredits,
    };
  }

  const configs = await getRuntimeConfigs();
  const kieApiKey = configs.kie_api_key || process.env.KIE_API_KEY;
  if (!kieApiKey) {
    return {
      internalTaskId: task.id,
      status: 'processing',
      mediaType,
      imageUrls: [],
      mediaUrls: [],
      model: task.model,
      costCredits: task.costCredits,
    };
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
      return {
        internalTaskId: task.id,
        status: 'processing',
        mediaType,
        imageUrls: [],
        mediaUrls: [],
        model: task.model,
        costCredits: task.costCredits,
      };
    }
    json = (await res.json()) as typeof json;
  } catch {
    return {
      internalTaskId: task.id,
      status: 'processing',
      mediaType,
      imageUrls: [],
      mediaUrls: [],
      model: task.model,
      costCredits: task.costCredits,
    };
  }

  const data = json.data;
  if (!data) {
    return {
      internalTaskId: task.id,
      status: 'processing',
      mediaType,
      imageUrls: [],
      mediaUrls: [],
      model: task.model,
      costCredits: task.costCredits,
    };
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
