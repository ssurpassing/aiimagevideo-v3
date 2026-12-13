import { control, saveSQL } from './events';
import { getDb } from '@/lib/db';

export async function refreshSearchConsole(now: number) {
  const {
    OPS_GSC_SITE: site,
    OPS_GSC_CLIENT_ID: client_id,
    OPS_GSC_CLIENT_SECRET: client_secret,
    OPS_GSC_REFRESH_TOKEN: refresh_token,
  } = process.env;
  if (!site || !client_id || !client_secret || !refresh_token) return;
  const date = (ago: number) => new Date(now - ago * 86400000).toISOString().slice(0, 10);
  const endDate = date(3),
    startDate = date(30);
  if ((await control('gsc', { endDate: '' })).endDate === endDate) return;
  const options = { method: 'POST', redirect: 'error' as const, signal: AbortSignal.timeout(15000) };
  const token = await fetch('https://oauth2.googleapis.com/token', {
    ...options,
    body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: 'refresh_token' }),
  });
  if (!token.ok) throw new Error('Google OAuth unavailable');
  const { access_token } = await token.json();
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
