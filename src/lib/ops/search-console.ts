import { sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { control, saveSQL } from './events';
import { getDb } from '@/lib/db';

const tokenUrl = 'https://oauth2.googleapis.com/token';
async function googleToken(scope: 'analytics.readonly' | 'webmasters.readonly') {
  const options = { method: 'POST', redirect: 'error' as const, signal: AbortSignal.timeout(15000) };
  const {
    OPS_GOOGLE_READER: iss,
    OPS_GSC_CLIENT_ID: client_id,
    OPS_GSC_CLIENT_SECRET: client_secret,
    OPS_GSC_REFRESH_TOKEN: refresh_token,
  } = process.env;
  let body: URLSearchParams;
  if (iss) {
    const key = await readFile('/run/aiiv-google/reader.pem');
    const encode = (data: object) => Buffer.from(JSON.stringify(data)).toString('base64url');
    const iat = Math.floor(Date.now() / 1000);
    const header = encode({ alg: 'RS256', typ: 'JWT', kid: process.env.OPS_GOOGLE_KEY_ID });
    const claims = encode({
      iss,
      scope: 'https://www.googleapis.com/auth/' + scope,
      aud: tokenUrl,
      iat,
      exp: iat + 1800,
    });
    const input = header + '.' + claims;
    const assertion = input + '.' + sign('sha256', Buffer.from(input), key).toString('base64url');
    body = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion });
  } else if (scope === 'webmasters.readonly' && client_id && client_secret && refresh_token) {
    body = new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: 'refresh_token' });
  } else return;
  const token = await fetch(tokenUrl, { ...options, body });
  if (!token.ok) throw new Error('Google OAuth unavailable');
  return (await token.json()).access_token as string;
}

export async function refreshSearchConsole(now: number) {
  const site = process.env.OPS_GSC_SITE;
  if (!site) return;
  const date = (ago: number) => new Date(now - ago * 86400000).toISOString().slice(0, 10);
  const endDate = date(3),
    startDate = date(30);
  if ((await control('gsc', { endDate: '' })).endDate === endDate) return;
  const options = { method: 'POST', redirect: 'error' as const, signal: AbortSignal.timeout(15000) };
  const access_token = await googleToken('webmasters.readonly');
  if (!access_token) return;
  const response = await fetch(
    'https://searchconsole.googleapis.com/webmasters/v3/sites/' +
      encodeURIComponent(site) +
      '/searchAnalytics/query',
    {
      ...options,
      headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ startDate, endDate, dimensions: ['page'], rowLimit: 25 }),
    },
  );
  if (!response.ok) throw new Error('Google search data unavailable');
  const rows = ((await response.json()).rows || []).map(
    (r: { keys: string[]; clicks: number; impressions: number }) => ({
      subject: new URL(r.keys[0]).pathname,
      clicks: r.clicks,
      impressions: r.impressions,
    }),
  );
  await getDb().execute(saveSQL('gsc', { startDate, endDate, rows }));
}

export async function refreshAnalytics(now: number) {
  const property = process.env.OPS_GA4_PROPERTY;
  if (!property || !/^\d+$/.test(property)) return;
  const date = (ago: number) => new Date(now - ago * 86400000).toISOString().slice(0, 10);
  const startDate = date(28),
    endDate = date(1);
  if ((await control('ga4', { endDate: '' })).endDate === endDate) return;
  const token = await googleToken('analytics.readonly');
  if (!token) return;
  const response = await fetch(
    'https://analyticsdata.googleapis.com/v1beta/properties/' + property + ':runReport',
    {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'pagePath' }],
        metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
        orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
        limit: '25',
      }),
    },
  );
  if (!response.ok) throw new Error('Google Analytics unavailable');
  type GaRow = { dimensionValues: { value: string }[]; metricValues: { value: string }[] };
  const rows = ((await response.json()).rows || []).map((r: GaRow) => ({
    subject: r.dimensionValues[0].value,
    gaActive: Number(r.metricValues[0].value),
    gaViews: Number(r.metricValues[1].value),
  }));
  await getDb().execute(saveSQL('ga4', { startDate, endDate, rows }));
}
