import { sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';

export const schemaSql = [
  `create table if not exists v3_ops_event (
    id bigint generated always as identity primary key, at timestamptz not null default now(),
    kind text not null, actor text, subject text not null default '', data jsonb not null default '{}')`,
  'create index if not exists v3_ops_time on v3_ops_event(at desc)',
  'create index if not exists v3_ops_kind on v3_ops_event(kind,at desc)',
  'create index if not exists v3_ops_actor on v3_ops_event(actor,at desc)',
  `create table if not exists v3_ops_control (
    key text primary key, value jsonb not null, changed timestamptz not null default now())`,
];

let ready: Promise<void> | undefined;
export function ensureOps() {
  return (ready ??= getDb()
    .transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(310052)`);
      for (const query of schemaSql) await tx.execute(sql.raw(query));
    })
    .catch((error) => {
      ready = undefined;
      throw error;
    }));
}

export function eventSQL(kind: string, subject = '', actor?: string | null, data: object = {}) {
  return sql`insert into v3_ops_event(kind,subject,actor,data) values
    (${kind},${subject.slice(0, 160)},${actor ?? null},${JSON.stringify(data)}::jsonb)`;
}
export async function record(kind: string, subject = '', actor?: string | null, data: object = {}) {
  try {
    await ensureOps();
    await getDb().execute(eventSQL(kind, subject, actor, data));
  } catch {
    console.warn('[ops] event not recorded', kind);
  }
}

export async function control<T>(key: string, fallback: T): Promise<T> {
  await ensureOps();
  const [row] = await getDb().execute(sql`select value from v3_ops_control where key=${key}`);
  return (row?.value as T) ?? fallback;
}

export function saveSQL(key: string, value: unknown) {
  return sql`insert into v3_ops_control(key,value) values (${key},${JSON.stringify(value)}::jsonb)
    on conflict(key) do update set value=excluded.value,changed=now()`;
}

export const excluded = sql`select ur.user_id from user_role ur join role r on r.id=ur.role_id
  where r.name in ('admin','super_admin') and r.status='active' and (ur.expires_at is null or ur.expires_at>now())
  union select substring(key from 6) from v3_ops_control where key like 'test:%' and value='true'::jsonb`;
