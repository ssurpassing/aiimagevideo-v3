import { insights, analystRules, reportOptions } from '@/lib/ops/insights';
import { adminLocale } from '@/lib/i18n/locale';
import { ensureOps, record } from '@/lib/ops/events';
import crypto from 'crypto';
import { generateText } from 'ai';
import { desc, sql } from 'drizzle-orm';
import { getAdvisorLanguageModel } from '@/lib/ai/provider';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { invalidateSwrPrefix } from '@/lib/cache/server-cache';
import { getDb } from '@/lib/db';
import { subscription, v3AiOpsReport, v3SystemEvent } from '@/lib/db/schema';
import { logLlmUsage } from '@/lib/telemetry';

export const maxDuration = 60;

export async function POST(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const body = (await req.json()) as {
    reportType?: 'health' | 'tokens' | 'personas' | 'growth' | 'conversations' | 'custom';
    question?: string;
    locale?: string;
  };

  const reportType = body.reportType || 'growth';
  const locale = adminLocale(body.locale);
  await ensureOps();
  await record('audit', 'analysis', access.user?.id);
  const startedAt = Date.now();
  const db = getDb();

  const [kpiRes, recentEvents, recentSubs, behavior] = await Promise.all([
    db.execute(sql`
      SELECT
        (SELECT count(*)::int FROM "user") AS total_users,
        (SELECT count(*)::int FROM subscription WHERE status = 'active') AS active_subs,
        (SELECT count(*)::int FROM v3_kb_playbook WHERE status = 'published' AND media_type = 'image') AS image_playbooks,
        (SELECT count(*)::int FROM v3_kb_playbook WHERE status = 'published' AND media_type = 'video') AS video_playbooks,
        (SELECT count(*)::int FROM v3_creative_session) AS total_boards,
        (SELECT count(*)::int FROM ai_task) AS total_renders,
        (SELECT count(*)::int FROM ai_task WHERE status = 'failed') AS failed_renders,
        (SELECT count(*)::int FROM v3_llm_usage) AS llm_calls,
        (SELECT coalesce(sum(total_tokens), 0)::bigint FROM v3_llm_usage) AS total_tokens,
        (SELECT coalesce(sum(estimated_cost_usd), 0)::text FROM v3_llm_usage) AS total_cost_usd,
        (SELECT coalesce(round(avg(latency_ms)), 0)::int FROM v3_llm_usage) AS avg_latency_ms
    `),
    db.select().from(v3SystemEvent).orderBy(desc(v3SystemEvent.createdAt)).limit(10),
    db
      .select({
        planName: subscription.planName,
        amount: subscription.amount,
        interval: subscription.interval,
        status: subscription.status,
        creditsAmount: subscription.creditsAmount,
      })
      .from(subscription)
      .where(sql`status='active'`)
      .orderBy(desc(subscription.createdAt))
      .limit(8),
    insights(),
  ]);

  const kpi = (Array.from(kpiRes)[0] || {}) as Record<string, unknown>;
  const snapshot = {
    kpis: kpi,
    activeSubscriptions: recentSubs.map((s) => ({
      plan: s.planName,
      amountUsd: (s.amount || 0) / 100,
      interval: s.interval,
      status: s.status,
      credits: s.creditsAmount,
    })),
    recentSystemEvents: recentEvents.map((e) => ({
      level: e.level,
      source: e.source,
      latencyMs: e.latencyMs,
    })),
    ...behavior,
  };

  const focusPrompts: Record<string, string> = {
    health:
      'Audit system stability, recent errors/warnings, API latency, and reliability bottlenecks. Output severity-ranked root causes and concrete fixes.',
    tokens:
      'Analyze LLM token consumption, reasoning overhead, cost efficiency, and latency. Recommend concrete prompt/caching/model-routing optimizations.',
    personas:
      'Synthesize user personas from active subscribers, verticals, and recent user intents. Compare observed repeat creation, payments and workflow friction for each group.',
    growth:
      'Review subscription and playbook growth plus studioBriefs30d by entry path. A trailing /motion is the video brief variant of the same page, not another SEO URL. Compare both variants when present. visit, uploads and intent count sessions opening a named Studio brief, uploading and submitting. renders and newbuyers count accounts with subsequent completed generation and first V3 payment in the window. All channels, no keyword attribution. Suggest one target customer, keyword hypothesis, existing page and measurable 14-day experiment. Never invent search volume, traffic source or profitability. If empty, recommend a baseline check. Do not publish.',
    conversations:
      'Analyze recent user creative boards and session intents. Highlight top user goals, friction points, and new Agent tools or playbooks to build next.',
    custom: body.question?.trim() || 'Provide a concise executive operations review.',
  };

  const directive = focusPrompts[reportType] || focusPrompts.growth;
  const langInstruction =
    locale === 'zh'
      ? 'Respond in crisp, executive Chinese (简体中文) with Markdown headings and concise bullet points (under 650 Chinese characters).'
      : `Respond in crisp executive English with structured Markdown headings and concise bullets (under 400 words).`;

  try {
    const { model, modelId, providerType } = await getAdvisorLanguageModel();
    const res = await generateText({
      model,
      system: `You are the Chief Operating & Growth Intelligence Analyst for AIImageVideo V3 (AI Visual & Video Creative Director SaaS). Ground every insight strictly in the live JSON telemetry snapshot. Never invent metrics. ${analystRules} ${langInstruction}`,
      prompt: `## Objective\n${directive}\n\n## Live Telemetry Snapshot\n\`\`\`json\n${JSON.stringify(snapshot)}\n\`\`\``,
      ...reportOptions(providerType, modelId),
      abortSignal: AbortSignal.timeout(45_000),
    });

    const totalTokens = res.usage?.totalTokens ?? 0;
    await logLlmUsage({
      route: '/api/admin/ai-analyst',
      provider: providerType,
      model: modelId,
      promptTokens: res.usage?.inputTokens ?? 0,
      completionTokens: res.usage?.outputTokens ?? 0,
      reasoningTokens: res.usage?.reasoningTokens ?? 0,
      totalTokens,
      latencyMs: Date.now() - startedAt,
      status: res.text.trim() ? 'ok' : 'error',
      userId: access.user?.id || null,
    });

    if (!res.text.trim()) throw new Error('No report text returned');
    const titleMap: Record<string, string> = {
      health: locale === 'zh' ? '系统健康与异常根因诊断报告' : 'System Health & Anomaly Audit',
      tokens: locale === 'zh' ? 'LLM Token 消耗与成本优化报告' : 'LLM Token & Cost Optimization Audit',
      personas: locale === 'zh' ? '用户画像与高价值分层分析' : 'User Persona & LTV Segmentation Report',
      growth:
        locale === 'zh' ? '增长漏斗与多模态 pSEO 机会简报' : 'Growth Funnel & Multi-Modal SEO Brief',
      conversations:
        locale === 'zh' ? '用户会话意图与需求洞察报告' : 'User Conversation & Intent Analysis',
      custom:
        body.question?.trim().slice(0, 60) ||
        (locale === 'zh' ? '自定义 AI 运营洞察' : 'Custom AI Operations Insight'),
    };

    const reportId = `rpt_${crypto.randomBytes(6).toString('hex')}`;
    const saved = {
      id: reportId,
      reportType,
      title: titleMap[reportType] || 'Executive AI Audit',
      question: body.question?.trim() || directive,
      summaryMd: res.text.trim(),
      metricsJson: { ...kpi, ...behavior },
      model: modelId,
      totalTokens,
    };

    await db.insert(v3AiOpsReport).values(saved);
    invalidateSwrPrefix('admin:');

    return Response.json({
      ok: true,
      report: { ...saved, createdAt: new Date().toISOString() },
      latencyMs: Date.now() - startedAt,
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'AI Analyst failed' },
      { status: 500 },
    );
  }
}
