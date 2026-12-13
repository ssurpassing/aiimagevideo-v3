const DAY = 86400000;
const OFFSET = 8 * 3600000;
export const localDay = (at: number) => new Date(at + OFFSET).toISOString().slice(0, 10);
export function windowFor(params: URLSearchParams, now = Date.now()) {
  const today = Date.parse(localDay(now)) - OFFSET;
  const key = params.get('period') || '7';
  let start = today - 6 * DAY,
    end = now;
  if (key === 'live') start = now - 3600000;
  if (key === 'today') start = today;
  if (key === 'yesterday') {
    start = today - DAY;
    end = today;
  }
  if (key === '30') start = today - 29 * DAY;
  if (key === 'custom') {
    start = Date.parse(params.get('from') || '') - OFFSET;
    end = Math.min(now, Date.parse(params.get('to') || '') - OFFSET + DAY);
  }
  if (!(end > start && end - start <= 93 * DAY)) throw new RangeError('date');
  // Compare partial days with the same time of day in the preceding period.
  const shift = key === 'live' ? 3600000 : Math.ceil((end - start) / DAY) * DAY;
  return {
    start,
    end,
    previous: start - shift,
    previousEnd: end - shift,
    bucket: key === 'live' ? 300 : shift === DAY ? 3600 : 86400,
  };
}
export type OpsWindow = ReturnType<typeof windowFor>;
export const estimatedCost = (credits: number) => (credits * 0.005) / 1.1;
