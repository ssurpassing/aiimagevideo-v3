import { insights, analystRules } from './insights';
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
  const [existing] = await db.execute(sql`select id from v3_ai_ops_report where id=${id}`);
  if (existing) return;
  const start = Date.now();
  const { model, modelId, providerType } = await getAdvisorLanguageModel();
  const result = await generateText({
    model,
    maxOutputTokens: 1300,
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
    promptTokens: result.usage.inputTokens,
    completionTokens: result.usage.outputTokens,
    latencyMs: Date.now() - start,
  });
  await db.execute(sql`insert into v3_ai_ops_report(id,title,report_type,summary_md,model,total_tokens)
 values (${id},${String(day.subject)},'daily',${result.text},${modelId},${result.usage.totalTokens || 0}) on conflict do nothing`);
}
