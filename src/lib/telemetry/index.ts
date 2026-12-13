import crypto from 'crypto';
import { getDb } from '@/lib/db';
import { v3LlmUsage, v3SystemEvent } from '@/lib/db/schema';

export function estimateLlmCostUsd(params: {
  model: string;
  promptTokens: number;
  completionTokens: number;
}): number {
  const m = (params.model || '').toLowerCase();
  // Approximate per-1M token pricing in USD
  let inRate = 0.5;
  let outRate = 1.5;
  if (m.includes('deepseek')) {
    inRate = 0.27;
    outRate = 1.1;
  } else if (m.includes('claude-sonnet') || m.includes('claude-3.5') || m.includes('claude-4')) {
    inRate = 3.0;
    outRate = 15.0;
  } else if (m.includes('gpt-4o-mini') || m.includes('flash')) {
    inRate = 0.15;
    outRate = 0.6;
  } else if (m.includes('gpt-4') || m.includes('gpt-5')) {
    inRate = 2.5;
    outRate = 10.0;
  }
  const usd =
    (Math.max(0, params.promptTokens) * inRate +
      Math.max(0, params.completionTokens) * outRate) /
    1_000_000;
  return Number(usd.toFixed(6));
}

export async function logSystemEvent(params: {
  level: 'info' | 'warn' | 'error' | 'critical';
  source: string;
  route?: string;
  statusCode?: number;
  latencyMs?: number;
  message: string;
  stack?: string;
  userId?: string | null;
  meta?: Record<string, unknown>;
}) {
  try {
    const db = getDb();
    await db.insert(v3SystemEvent).values({
      id: `evt_${crypto.randomBytes(6).toString('hex')}`,
      level: params.level,
      source: params.source,
      route: params.route || '',
      statusCode: params.statusCode ?? null,
      latencyMs: params.latencyMs ?? null,
      message: params.message.slice(0, 1200),
      stack: params.stack ? params.stack.slice(0, 4000) : null,
      userId: params.userId || null,
      metaJson: params.meta || {},
    });
  } catch {
    // Telemetry must never break primary request flow
  }
}

export async function logLlmUsage(params: {
  route: string;
  provider: string;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  reasoningTokens?: number;
  totalTokens?: number;
  latencyMs?: number;
  toolCallsCount?: number;
  status?: 'ok' | 'error' | 'fallback';
  errorMessage?: string;
  userId?: string | null;
  sessionId?: string | null;
}) {
  try {
    const promptTokens = Math.max(0, Math.round(params.promptTokens || 0));
    const completionTokens = Math.max(0, Math.round(params.completionTokens || 0));
    const reasoningTokens = Math.max(0, Math.round(params.reasoningTokens || 0));
    const totalTokens = Math.max(
      promptTokens + completionTokens,
      Math.round(params.totalTokens || 0)
    );
    const cost = estimateLlmCostUsd({
      model: params.model,
      promptTokens,
      completionTokens,
    });

    const db = getDb();
    await db.insert(v3LlmUsage).values({
      id: `llm_${crypto.randomBytes(6).toString('hex')}`,
      route: params.route,
      provider: params.provider,
      model: params.model,
      promptTokens,
      completionTokens,
      reasoningTokens,
      totalTokens,
      estimatedCostUsd: cost.toFixed(6),
      latencyMs: Math.max(0, Math.round(params.latencyMs || 0)),
      toolCallsCount: Math.max(0, Math.round(params.toolCallsCount || 0)),
      status: params.status || 'ok',
      errorMessage: params.errorMessage ? params.errorMessage.slice(0, 500) : null,
      userId: params.userId || null,
      sessionId: params.sessionId || null,
    });
  } catch {
    // Never fail user requests due to telemetry write
  }
}
