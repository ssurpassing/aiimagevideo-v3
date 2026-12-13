import { insights, analystRules, reportOptions } from './insights';
import { generateText } from 'ai';
import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { getAdvisorLanguageModel } from '@/lib/ai/provider';
import { logLlmUsage } from '@/lib/telemetry';

export async function dailyAnalysis(locale: string, actor?: string) {
  const db = getDb();
  const [day] = await db.execute(
    sql`select subject,data from v3_ops_event where kind='daily' order by at desc limit 1`,
  );
  if (!day) throw new Error('No report');
  const id = 'daily-' + day.subject + '-' + locale;
  const [existing] = await db.execute(
    sql`select id from v3_ai_ops_report where id=${id} and length(trim(summary_md))>0`,
  );
  if (existing) return;
  const start = Date.now();
  const { model, modelId, providerType } = await getAdvisorLanguageModel();
  const result = await generateText({
    model,
    ...reportOptions(providerType, modelId),
    abortSignal: AbortSignal.timeout(45000),
    system:
      analystRules +
      ' Write an operations brief in ' +
      locale +
      '. Use only the provided aggregates. Revenue includes estimated renewals. Period current is yesterday, previous is the prior day. Media costs are estimates at USD 0.005/1.1 per completed credit. State missing data. Mention active alerts and suggest up to three actions. No personal data. Plain text, concise.',
    prompt: JSON.stringify({ day, ...(await insights()) }),
  });
  await logLlmUsage({
    route: '/admin/reports',
    provider: providerType,
    model: modelId,
    userId: actor,
    status: result.text.trim() ? 'ok' : 'error',
    promptTokens: result.usage.inputTokens,
    completionTokens: result.usage.outputTokens,
    latencyMs: Date.now() - start,
  });
  if (!result.text.trim()) throw new Error('No report text returned');
  await db.execute(sql`insert into v3_ai_ops_report(id,title,report_type,summary_md,model,total_tokens)
 values (${id},${String(day.subject)},'daily',${result.text},${modelId},${result.usage.totalTokens || 0}) on conflict(id) do update
 set summary_md=excluded.summary_md,model=excluded.model,total_tokens=excluded.total_tokens
 where coalesce(trim(v3_ai_ops_report.summary_md),'')=''`);
}
