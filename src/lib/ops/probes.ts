import { AwsClient } from 'aws4fetch';
import { readFile, readdir, statfs } from 'node:fs/promises';
import os from 'node:os';
import { sql } from 'drizzle-orm';
import { getDb, getRuntimeConfigs } from '@/lib/db';
import { getStripeClient } from '@/lib/billing/stripe';
import { validateR2Identifiers } from '@/lib/storage/r2';

export async function kieBalance() {
  const c = await getRuntimeConfigs();
  const key = c.kie_api_key || process.env.KIE_API_KEY;
  if (!key) throw new Error('unconfigured');
  const res = await fetch('https://api.kie.ai/api/v1/chat/credit', {
    headers: { Authorization: 'Bearer ' + key },
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
  });
  const json = await res.json();
  if (!res.ok || json.code !== 200 || typeof json.data !== 'number')
    throw new Error('Balance unavailable');
  return json.data as number;
}

export async function stripeProbe() {
  const { stripe } = await getStripeClient();
  await stripe.balance.retrieve({}, { timeout: 6500, maxNetworkRetries: 0 });
}

export async function inventory(full = true) {
  const c = await getRuntimeConfigs();
  if (!c.r2_bucket_name || !c.r2_access_key || !c.r2_secret_key || !c.r2_account_id)
    throw new Error('unconfigured');
  const safeR2 = validateR2Identifiers(c.r2_account_id, c.r2_bucket_name);
  const client = new AwsClient({
    accessKeyId: c.r2_access_key,
    secretAccessKey: c.r2_secret_key,
    service: 's3',
    region: 'auto',
    retries: 1,
  });
  const base = 'https://' + safeR2.accountId + '.r2.cloudflarestorage.com/' + safeR2.bucket;
  let token = '',
    pages = 0,
    backup = 0,
    bytes = 0,
    objects = 0,
    due = 0,
    added = 0;
  const groups: Record<string, { bytes: number; objects: number }> = {};
  do {
    const url = new URL(base);
    url.searchParams.set('list-type', '2');
    url.searchParams.set('max-keys', full ? '1000' : '1');
    if (token) url.searchParams.set('continuation-token', token);
    const res = await client.fetch(url.href, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error('R2 list HTTP ' + res.status);
    const xml = await res.text();
    if (!xml.includes('ListBucketResult')) throw new Error('R2 list invalid');
    for (const [block] of xml.matchAll(/<Contents>[\s\S]*?<\/Contents>/g)) {
      const key = block.match(/<Key>(.*?)<\/Key>/)?.[1] || '';
      const size = Number(block.match(/<Size>(\d+)<\/Size>/)?.[1] || 0);
      const created = Date.parse(block.match(/<LastModified>(.*?)<\/LastModified>/)?.[1] || '');
      const expires = Number(key.match(/^v3\/retained\/(\d+)\//)?.[1]);
      let group = 'other';
      if (key.startsWith('_private_db_backups/')) {
        group = 'backup';
        backup = Math.max(backup, created || 0);
      } else if (expires) {
        group =
          'video' +
          [3, 7, 30].reduce((n, d) =>
            Math.abs(expires - created - d * 86400000) < Math.abs(expires - created - n * 86400000)
              ? d
              : n,
          );
        if (expires < Date.now() + 86400000) due += size;
      } else if (key.startsWith('v3/uploads/')) group = 'ref';
      else if (key.startsWith('v3/generated/')) group = 'images';
      else if (key.startsWith('v3/generated-videos/') || key.startsWith('v3/stitched/'))
        group = 'videos';
      const item = (groups[group] ??= { bytes: 0, objects: 0 });
      item.bytes += size;
      item.objects++;
      bytes += size;
      objects++;
      if (created > Date.now() - 86400000) added += size;
    }
    token =
      xml
        .match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1]
        ?.replaceAll('&amp;', '&') || '';
    pages++;
  } while (full && token && pages < 100);
  return { at: Date.now(), bytes, objects, due, added, backup, groups, partial: !!token };
}

const read = async (path: string) => readFile(path, 'utf8').catch(() => '');
let prior: { idle: number; total: number } | undefined;
export async function machine() {
  const [mem, stat, disk, processes, usage, limit, net] = await Promise.all([
    read('/proc/meminfo'),
    prior ? '' : read('/proc/stat'),
    statfs('/').catch(() => null),
    readdir('/proc').catch(() => []),
    read('/sys/fs/cgroup/memory.current'),
    read('/sys/fs/cgroup/memory.max'),
    read('/proc/net/dev'),
  ]);
  const value = (key: string) => Number(mem.match(new RegExp(key + ':\\s+(\\d+)'))?.[1]) * 1024;
  const counters = (raw: string) => {
    const ticks = raw.split('\n')[0].trim().split(/\s+/).slice(1, 9).map(Number);
    return { total: ticks.reduce((a, b) => a + b, 0), idle: ticks[3] + ticks[4] };
  };
  if (!prior && stat) {
    prior = counters(stat);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  const { total, idle } = counters(prior ? await read('/proc/stat') : stat);
  const cpu =
    prior && total > prior.total
      ? Math.round(100 * (1 - (idle - prior.idle) / (total - prior.total)))
      : null;
  prior = { total, idle };
  const ffmpeg = (
    await Promise.all(processes.filter((p) => /^\d+$/.test(p)).map((p) => read('/proc/' + p + '/comm')))
  ).filter((x) => x.trim() === 'ffmpeg').length;
  const traffic = net
    .split('\n')
    .filter((l) => l.includes(':') && !l.includes('lo:'))
    .map((l) => l.split(':')[1].trim().split(/\s+/).map(Number));
  const started = performance.now();
  const [db] = await getDb()
    .execute(sql`select (select count(*) from pg_stat_activity where backend_type='client backend') clients,
 current_setting('max_connections') max, pg_database_size(current_database()) bytes`);
  return {
    at: Date.now(),
    cpu,
    ram: Math.round(
      100 * (1 - (value('MemAvailable') || os.freemem()) / (value('MemTotal') || os.totalmem())),
    ),
    swap: value('SwapTotal') - value('SwapFree') || 0,
    disk: disk ? Math.round(100 * (1 - disk.bavail / disk.blocks)) : null,
    space: disk ? disk.bavail * disk.bsize : null,
    container: Number(limit) > 0 ? Math.round((Number(usage) * 100) / Number(limit)) : null,
    uptime: Math.round(process.uptime()),
    ffmpeg,
    rx: traffic.reduce((n, a) => n + a[0], 0),
    tx: traffic.reduce((n, a) => n + a[8], 0),
    dbms: Math.round(performance.now() - started),
    dbpct: Math.round((Number(db.clients) * 100) / Number(db.max)),
    dbbytes: Number(db.bytes),
  };
}
