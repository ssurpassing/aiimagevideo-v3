import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { cache } from 'react';
import type { Decision } from './editorial';

export const publishedSections = cache(async () => {
  const rows = await getDb().execute(sql`select value from v3_ops_control
    where key like 'editor:/%' and value->>'status'='live'`).catch(() => []);
  return rows.flatMap(r => {
    const decision = r.value as Decision;
    return decision.section ? [decision.section] : [];
  });
});

export async function publishedGuides() {
  return (await publishedSections()).flatMap(s => s.guide ? [s.guide] : []);
}
