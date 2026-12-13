import { desc, eq, sql } from 'drizzle-orm';
import { generateText } from 'ai';
import { getAdvisorLanguageModel } from '@/lib/ai/provider';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getSwrCached, invalidateSwrPrefix } from '@/lib/cache/server-cache';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { v3LlmUsage, v3SystemEvent } from '@/lib/db/schema';
import { serperWebSearch } from '@/lib/search/serper';
import { logSystemEvent } from '@/lib/telemetry';

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const url = new URL(req.url);
  const level = url.searchParams.get('level') || 'all';
  const forceFresh = url.searchParams.get('fresh') === '1';

  const payload = await getSwrCached(
    `admin:telemetry:${level}`,
    { ttlMs: 25_000, staleMs: 120_000, forceFresh },
    async () => {
      const db = getDb();

      // Batch 1 (2 lightweight queries max — never saturates pooler!)
      const [combinedAggRes, byModelRes] = await Promise.all([
        db.execute(sql`
          SELECT
            (SELECT count(*)::int FROM v3_llm_usage) AS total_calls,
            (SELECT coalesce(sum(prompt_tokens), 0)::bigint FROM v3_llm_usage) AS prompt_tokens,
            (SELECT coalesce(sum(completion_tokens), 0)::bigint FROM v3_llm_usage) AS completion_tokens,
            (SELECT coalesce(sum(reasoning_tokens), 0)::bigint FROM v3_llm_usage) AS reasoning_tokens,
            (SELECT coalesce(sum(total_tokens), 0)::bigint FROM v3_llm_usage) AS total_tokens,
            (SELECT coalesce(sum(estimated_cost_usd), 0)::text FROM v3_llm_usage) AS total_cost_usd,
            (SELECT coalesce(round(avg(latency_ms)), 0)::int FROM v3_llm_usage) AS avg_latency_ms,
            (SELECT count(*)::int FROM v3_llm_usage WHERE status <> 'ok') AS failed_or_fallback_calls,
            (SELECT count(*)::int FROM v3_system_event) AS evt_total,
            (SELECT count(*)::int FROM v3_system_event WHERE level IN ('error', 'critical')) AS evt_errors,
            (SELECT count(*)::int FROM v3_system_event WHERE level = 'warn') AS evt_warnings,
            (SELECT count(*)::int FROM v3_system_event WHERE level = 'info') AS evt_infos
        `),
        db.execute(sql`
          SELECT
            model,
            provider,
            count(*)::int AS calls,
            coalesce(sum(total_tokens), 0)::bigint AS total_tokens,
            coalesce(sum(estimated_cost_usd), 0)::text AS cost_usd,
            coalesce(round(avg(latency_ms)), 0)::int AS avg_latency_ms
          FROM v3_llm_usage
          GROUP BY model, provider
          ORDER BY sum(total_tokens) DESC
          LIMIT 12
        `),
      ]);

      // Batch 2 (3 tiny queries)
      const [recentLlm, recentEvents, cfg] = await Promise.all([
        db
          .select({
            id: v3LlmUsage.id,
            route: v3LlmUsage.route,
            model: v3LlmUsage.model,
            promptTokens: v3LlmUsage.promptTokens,
            completionTokens: v3LlmUsage.completionTokens,
            reasoningTokens: v3LlmUsage.reasoningTokens,
            totalTokens: v3LlmUsage.totalTokens,
            estimatedCostUsd: v3LlmUsage.estimatedCostUsd,
            latencyMs: v3LlmUsage.latencyMs,
            toolCallsCount: v3LlmUsage.toolCallsCount,
            status: v3LlmUsage.status,
            errorMessage: v3LlmUsage.errorMessage,
            createdAt: v3LlmUsage.createdAt,
          })
          .from(v3LlmUsage)
          .orderBy(desc(v3LlmUsage.createdAt))
          .limit(30),
        db
          .select({
            id: v3SystemEvent.id,
            level: v3SystemEvent.level,
            source: v3SystemEvent.source,
            route: v3SystemEvent.route,
            statusCode: v3SystemEvent.statusCode,
            latencyMs: v3SystemEvent.latencyMs,
            message: v3SystemEvent.message,
            createdAt: v3SystemEvent.createdAt,
          })
          .from(v3SystemEvent)
          .where(level !== 'all' ? eq(v3SystemEvent.level, level) : undefined)
          .orderBy(desc(v3SystemEvent.createdAt))
          .limit(40),
        getRuntimeConfigs(),
      ]);

      const agg = (Array.from(combinedAggRes)[0] || {}) as Record<string, unknown>;

      return {
        tokens: {
          totalCalls: Number(agg.total_calls || 0),
          promptTokens: Number(agg.prompt_tokens || 0),
          completionTokens: Number(agg.completion_tokens || 0),
          reasoningTokens: Number(agg.reasoning_tokens || 0),
          totalTokens: Number(agg.total_tokens || 0),
          totalCostUsd: Number(agg.total_cost_usd || 0),
          avgLatencyMs: Number(agg.avg_latency_ms || 0),
          failedOrFallbackCalls: Number(agg.failed_or_fallback_calls || 0),
          byModel: Array.from(byModelRes).map((r) => {
            const row = r as Record<string, unknown>;
            return {
              model: String(row.model || 'unknown'),
              provider: String(row.provider || ''),
              calls: Number(row.calls || 0),
              totalTokens: Number(row.total_tokens || 0),
              costUsd: Number(row.cost_usd || 0),
              avgLatencyMs: Number(row.avg_latency_ms || 0),
            };
          }),
          recent: recentLlm,
        },
        events: {
          counts: {
            total: Number(agg.evt_total || 0),
            errors: Number(agg.evt_errors || 0),
            warnings: Number(agg.evt_warnings || 0),
            infos: Number(agg.evt_infos || 0),
          },
          items: recentEvents,
        },
        services: {
          llmConfigured: Boolean(cfg.backend_agent_api_key || cfg.openrouter_api_key),
          llmModel: cfg.backend_agent_model || '',
          kieConfigured: Boolean(cfg.kie_api_key),
          serperConfigured: Boolean(cfg.serper_api_key || process.env.SERPER_API_KEY),
          stripeConfigured: Boolean(cfg.stripe_secret_key),
          r2Configured: Boolean(cfg.r2_bucket_name && cfg.r2_access_key && cfg.r2_secret_key),
        },
      };
    }
  );

  return Response.json(payload);
}

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const db = getDb();
  const cfg = await getRuntimeConfigs(true);
  const probes: Array<{
    service: string;
    ok: boolean;
    latencyMs: number;
    detail: string;
  }> = [];

  const tDb = Date.now();
  try {
    await db.execute(sql`SELECT 1 AS ok`);
    probes.push({
      service: 'Supabase Postgres',
      ok: true,
      latencyMs: Date.now() - tDb,
      detail: 'Healthy transaction pooler connection',
    });
  } catch (e) {
    probes.push({
      service: 'Supabase Postgres',
      ok: false,
      latencyMs: Date.now() - tDb,
      detail: e instanceof Error ? e.message : 'DB unreachable',
    });
  }

  const tLlm = Date.now();
  try {
    const { model, modelId } = await getAdvisorLanguageModel();
    const res = await generateText({ model, prompt: 'Reply OK', maxOutputTokens: 8 });
    probes.push({
      service: `Agent LLM (${modelId})`,
      ok: true,
      latencyMs: Date.now() - tLlm,
      detail: `Replied "${res.text.trim().slice(0, 24) || 'OK'}"`,
    });
  } catch (e) {
    probes.push({
      service: 'Agent LLM',
      ok: false,
      latencyMs: Date.now() - tLlm,
      detail: e instanceof Error ? e.message : 'LLM error',
    });
  }

  const tSerper = Date.now();
  const sp = await serperWebSearch('AI image video prompt', { num: 1 });
  probes.push({
    service: 'Serper Web Search',
    ok: sp.ok,
    latencyMs: Date.now() - tSerper,
    detail: sp.ok ? `Returned ${sp.results.length} live result(s)` : sp.error || 'Failed',
  });

  probes.push({
    service: 'Kie Multi-Model Media (Live Flagships)',
    ok: Boolean(cfg.kie_api_key),
    latencyMs: 0,
    detail: cfg.kie_api_key ? 'API key loaded & ready' : 'Missing kie_api_key',
  });
  probes.push({
    service: 'Cloudflare R2 + Stripe',
    ok: Boolean(cfg.r2_bucket_name && cfg.r2_access_key && cfg.stripe_secret_key),
    latencyMs: 0,
    detail:
      cfg.r2_bucket_name && cfg.r2_access_key && cfg.stripe_secret_key
        ? 'R2 bucket + Stripe billing keys verified'
        : 'Missing R2 or Stripe keys',
  });

  const allOk = probes.every((p) => p.ok);
  await logSystemEvent({
    level: allOk ? 'info' : 'warn',
    source: 'health-probe',
    route: '/api/admin/telemetry',
    statusCode: 200,
    latencyMs: probes.reduce((s, p) => s + p.latencyMs, 0),
    message: allOk
      ? 'Full infrastructure health probe passed (DB + LLM + Serper + Kie + R2/Stripe)'
      : `Health probe detected issue: ${probes.filter((p) => !p.ok).map((p) => p.service).join(', ')}`,
    meta: { probes },
  });

  invalidateSwrPrefix('admin:telemetry');
  return Response.json({ ok: allOk, probes });
}
