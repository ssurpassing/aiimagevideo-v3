'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { RefreshCw, CircleAlert, Loader2, Download, ArrowUpRight, Activity } from 'lucide-react';
import { useLocale } from './LocaleProvider';
import type { Research } from '@/lib/ops/research';
import { industryWorkflows, briefSubject } from '@/lib/seo/workflows';
import { opsText, storeText } from '@/lib/i18n/ui-extra';
import { estimatedCost, localDay } from '@/lib/ops/range';

import styles from './Operations.module.css';

type Row = Record<string, string | number | boolean | null>;
type Collection = Record<string, Row[]>;
type Catalog = {
  id: string;
  name: string;
  media: string;
  base: number;
  paused: boolean;
  featured: boolean;
};
type Snapshot = {
  now: number;
  notifications: boolean;
  catalog: Catalog[];
  range: { bucket: number; start: number; end: number };
  state: {
    research?: Research;
    editorialRun?: { at: number; pending:number; live:number; held:number; errors:number };
    machine: Row;
    alerts: Row;
    inventory: {
      groups: Record<string, Row>;
      at: number;
      bytes: number;
      added: number;
      objects: number;
      backup: number;
      due: number;
      partial: boolean;
    };
    balance: Row;
    costs: Row;
    ga4: { startDate: string; endDate: string; rows: Row[] };
    gsc: { startDate: string; endDate: string; rows: Row[] };
  };
  summary: Collection & {
    firstpay: number;
    repeatpay: number;
    funnel: number[];
    dau: number;
    wau: number;
    mau: number;
    online: number;
    tracking: string;
    mrr: number;
    outstanding: number;
    cancellations: number;
  };
  person: Row;
  covers: Row;
  storage: Row;
  cleanup: Row;
  history: (Row & { data: { target?: string; value?: number; stats?: Row[]; deleted?: number } })[];
} & Record<
  'recent' | 'tasks' | 'samples' | 'runs' | 'timeline' | 'reports' | 'services' | 'models' | 'grants' | 'logins' | 'orders' | 'ledger' | 'segments30d' | 'intents30d' | 'failures24h',
  Row[]
>;
type Translate = (key: string) => string;
type Cell = string | number | ReactNode;
const nav = (view: string) => '/admin?view=' + view;
const num = (x: unknown) => Number(x) || 0;
const usd = (n: number) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const size = (n: unknown) =>
  n == null
    ? '—'
    : num(n) > 1073741824
      ? (num(n) / 1073741824).toFixed(2) + ' GiB'
      : (num(n) / 1048576).toFixed(2) + ' MiB';
const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) + '%' : '—');
function Panel({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.panel}>
      <header>
        <h2>{title}</h2>
        {extra}
      </header>
      {children}
    </section>
  );
}
function Grid({ items }: { items: Array<[string, Cell, string?, string?]> }) {
  return (
    <div className={styles.grid}>
      {items.map(([name, value, sub, href]) => {
        const body = (
          <>
            <span>
              {name}
              {href && <ArrowUpRight size={14} />}
            </span>
            <strong>{value ?? '—'}</strong>
            {sub && <small>{sub}</small>}
          </>
        );
        return href ? (
          <Link key={name} href={href}>
            {body}
          </Link>
        ) : (
          <div key={name}>{body}</div>
        );
      })}
    </div>
  );
}

function Chart({
  rows,
  series,
  t,
  fmt,
}: {
  rows: Row[];
  series: string[];
  t: Translate;
  fmt: (x: number) => string;
}) {
  const palette = ['#087c72', '#e59516', '#cc5555'];
  const high = Math.max(1, ...rows.flatMap((r) => series.map((k) => num(r[k]))));
  const [cursor, setCursor] = useState<number | null>(null);
  const current = rows[cursor ?? rows.length - 1] || rows[rows.length - 1];
  if (!current) return <p>{t('empty')}</p>;
  const x = (i: number) => (rows.length === 1 ? 300 : (i * 600) / (rows.length - 1));
  const y = (v: unknown) => 142 - (num(v) * 130) / high;
  return (
    <div className={styles.chart}>
      <div>
        {series.map((k, i) => (
          <span key={k}>
            <i style={{ background: palette[i] }} />
            {k==='cpu'?'CPU':t(k)} <b>{current[k] ?? '—'}</b>
          </span>
        ))}
        <time>{fmt(num(current.slot))}</time>
      </div>
      <svg
        viewBox="0 0 600 150"
        preserveAspectRatio="none"
        onPointerLeave={() => setCursor(null)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setCursor(
            Math.max(
              0,
              Math.min(
                rows.length - 1,
                Math.round(((e.clientX - box.x) / box.width) * (rows.length - 1)),
              ),
            ),
          );
        }}
      >
        {[12, 44, 77, 110, 142].map((n) => (
          <path key={n} d={'M0 ' + n + 'H600'} stroke="#eeeae1" strokeDasharray="4 4" />
        ))}
        {series.map((key, j) => (
          <g key={key}>
            <polyline
              fill="none"
              stroke={palette[j]}
              strokeWidth={2.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              points={rows.map((r, i) => x(i) + ',' + y(r[key])).join(' ')}
            />
            <circle cx={x(rows.indexOf(current))} cy={y(current[key])} r="4" fill={palette[j]} />
          </g>
        ))}
      </svg>
      <footer>
        <span>{fmt(num(rows[0].slot))}</span>
        <span>{fmt(num(rows[rows.length - 1].slot))}</span>
      </footer>
    </div>
  );
}

export default function Operations() {
  const params = useSearchParams();
  return <Desk key={params.toString()} params={params.toString()} />;
}
function Desk({ params }: { params: string }) {
  const { locale } = useLocale();
  const t: Translate = (k) => opsText(locale, k);
  const initial = new URLSearchParams(params);
  const mode = initial.get('view') || 'overview';
  const id = initial.get('id') || '';
  const [period, setPeriod] = useState(initial.get('period') || '7');
  const [from, setFrom] = useState(initial.get('from') || localDay(Date.now() - 6 * 86400000));
  const [to, setTo] = useState(initial.get('to') || localDay(Date.now()));
  const [internal, setInternal] = useState(initial.get('internal') === '1');
  const [q, setQ] = useState(initial.get('q') || '');
  const [status, setStatus] = useState(initial.get('status') || '');
  const [page, setPage] = useState(0);
  const [model, setModel] = useState(initial.get('model') || '');
  const [data, setData] = useState<Snapshot>();
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [version, reload] = useState(0);
  const [auto, setAuto] = useState(true);
  const periodParams = new URLSearchParams({
    period,
    from,
    to,
    internal: internal ? '1' : '0',
  }).toString();
  const query =
    new URLSearchParams({ mode, id, q, status, model, page: String(page) }) + '&' + periodParams;
  const go = (key: string, rest = '') => nav(key) + '&' + periodParams + rest;
  const date = (v: unknown) =>
    v
      ? new Date(v as string | number).toLocaleString(locale, {
          timeZone: 'Asia/Shanghai',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      : '—';
  const load = useCallback(
    async (signal: AbortSignal, fresh = false) => {
      setBusy(true);
      try {
        const res = await fetch('/api/admin/ops?' + query + (fresh ? '&fresh=1' : ''), {
          signal,
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(res.status === 400 ? 'invalid' : 'failedLoad');
        const payload = await res.json();
        if (!signal.aborted) {
          setData(payload);
          setError('');
        }
      } catch (err) {
        if (!signal.aborted)
          setError(err instanceof Error && err.message === 'invalid' ? 'invalid' : 'failedLoad');
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    },
    [query],
  );
  useEffect(() => {
    const controller = new AbortController();
    const initial = setTimeout(() => void load(controller.signal, version > 0), 200);
    const timer = setInterval(() => {
      if (auto && !document.hidden) void load(controller.signal);
    }, 60000);
    return () => {
      controller.abort();
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [auto, load, version]);
  async function act(action: string, body: object = {}, ask = true, label = action) {
    if (working || (ask && !window.confirm(t('confirm') + ' · ' + t(label) + '?'))) return;
    setWorking(true);
    try {
      const res = await fetch('/api/admin/ops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, locale, ...body }),
      });
      if (!res.ok) throw new Error();
      reload((n) => n + 1);
    } catch {
      setError('failedLoad');
    } finally {
      setWorking(false);
    }
  }
  async function consult(reportType:string, question=''){
    if(working)return;
    setWorking(true);
    try{
      const res=await fetch('/api/admin/ai-analyst',{method:'POST',headers:{'Content-Type':'application/json'}, body:JSON.stringify({reportType,question,locale})});
      if(!res.ok)throw Error();
      reload(n=>n+1);
    }catch{setError('failedLoad')}finally{setWorking(false)}
  }
  const button = (key: string, onClick: () => void) => (
    <button type="button" disabled={working} onClick={onClick}>
      {t(key)}
    </button>
  );
  const toggle = (action: string, id: string, on: boolean, label: string) =>
    button(label, () => act(action, { id, value: !on }, true, label));
  function table(keys: string[], rows: Cell[][]) {
    if (!rows.length) return <p className={styles.empty}>{t('empty')}</p>;
    return (
      <div className={styles.scroll}>
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j}>{v ?? '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const rows = (keys: string[], list: Row[] = []) =>
    table(
      keys,
      list.map((r) =>
        keys.map((k) => (k === 'at' ? date(r[k]) : typeof r[k] === 'string' ? t(String(r[k])) : r[k])),
      ),
    );
  const alertEntries = Object.entries(data?.state?.alerts || {});
  const host = data?.state?.machine || {};
  const stale = !host.at || Date.now() - num(host.at) > 12 * 60000;
  const showInternal = ['overview', 'growth', 'finance', 'models', 'seo', 'queue'].includes(mode);
  function render(d: Snapshot) {
    const s = d.summary;
    const state = d.state || {};
    const catalog = d.catalog || [];
    const name = (id: unknown) => catalog.find((m) => m.id === id)?.name || String(id);
    const inventory = state.inventory;
    const reports = d.history || [];
    const stats = s?.stats || [];
    const cur = stats.find((x) => x.period === 'current' && x.slot == null) || {};
    const prev = stats.find((x) => x.period === 'previous' && x.slot == null) || {};
    const conf = state.costs || {};
    const days = (d.range?.end - d.range?.start) / 86400000;
    const totalCost = (r: Row, span = days) =>
      estimatedCost(num(r.credits)) +
      num(r.llm) +
      ((num(conf.storage) + num(conf.hosting) + num(conf.search)) * span) / 30 +
      (num(r.revenue) * num(conf.fees)) / 100;
    const settled = num(cur.images) + num(cur.videos);
    const timeline: Row[] = [];
    if (d.range) {
      const step = d.range.bucket;
      for (
        let slot = Math.floor((d.range.start / 1000 + 28800) / step) * step - 28800;
        slot < d.range.end / 1000;
        slot += step
      ) {
        const r = stats.find((a) => a.period === 'current' && a.slot === slot) || {};
        timeline.push({
          slot,
          images: num(r.images),
          videos: num(r.videos),
          failed: num(r.failed),
          revenue: +num(r.revenue).toFixed(2),
          cost: +totalCost(
            r,
            (Math.min(d.range.end, (slot + step) * 1000) - Math.max(d.range.start, slot * 1000)) /
              86400000,
          ).toFixed(2),
          users: num(r.users),
          signups: num(r.signups),
        });
      }
    }
    const fmt = (n: number) =>
      d.range?.bucket < 86400 ? date(n * 1000).slice(-5) : localDay(n * 1000).slice(5);
    const chart = (title: string, series: string[], list = timeline) => (
      <Panel title={t(title)}>
        <Chart rows={list} series={series} t={t} fmt={fmt} />
      </Panel>
    );
    const delta = (key: string) => {
      const change = num(cur[key]) - num(prev[key]);
      return (change > 0 ? '+' : '') + change.toFixed(key === 'revenue' ? 2 : 0) + ' · ' + t('compare');
    };
    const cards = (
      <Grid
        items={[
          [t('users'), num(cur.users), delta('users'), go('growth')],
          [t('signups'), num(cur.signups), delta('signups'), go('growth')],
          [t('revenue'), usd(num(cur.revenue)), delta('revenue'), go('finance')],
          [
            t('profit'),
            usd(num(cur.revenue) - totalCost(cur)),
            t('cost') + ' ' + usd(totalCost(cur)),
            go('finance'),
          ],
          [t('images'), num(cur.images), delta('images'), go('models')],
          [t('videos'), num(cur.videos), delta('videos'), go('models')],
          [
            t('success'),
            pct(settled, settled + num(cur.failed)),
            t('failed') + ' ' + num(cur.failed),
            go('queue', '&status=failed'),
          ],
          [t('pending'), num(cur.pending), t('online') + ' · ' + num(s?.online), go('queue')],
        ]}
      />
    );
    const models = s?.models || [];
    const history = (
      <Panel title={t('history')}>
        {table(
          ['at', 'kind', 'subject', 'value'],
          reports.map((r) => [
            date(r.at),
            t(String(r.kind)),
            t(String(r.subject)),
            r.data.value ?? r.data.deleted,
          ]),
        )}
      </Panel>
    );
    const alerts = (
      <Link href={nav('health')} className={styles.alert} data-issue={stale || !!alertEntries.length}>
        {stale || alertEntries.length ? <CircleAlert size={17} /> : <Activity size={17} />}
        <b>
          {stale
            ? t('stale')
            : alertEntries.length
              ? t('alerts') + ' · ' + alertEntries.length
              : t('clear')}
        </b>
        <span>{alertEntries.map(([k, v]) => t(k) + ' ' + v).join('  ·  ')}</span>
        <time>{date(host.at)}</time>
        <ArrowUpRight size={15} />
      </Link>
    );
    switch (mode) {
      case 'overview':
        return (
          <>
            {alerts}
            {cards}
            <div className={styles.pair}>
              {chart('trend', ['images', 'videos', 'failed'])}
              {chart('growth', ['users', 'signups'])}
            </div>
            <div className={styles.pair}>
              <Panel title={t('models')} extra={<Link href={go('models')}>↗</Link>}>
                {table(
                  ['model', 'total', 'success', 'P95 (s)'],
                  models
                    .slice(0, 7)
                    .map((m) => [
                      <Link href={go('queue', '&model=' + m.model)}>{name(m.model)}</Link>,
                      m.total,
                      pct(num(m.done), num(m.done) + num(m.failed)),
                      m.p95,
                    ]),
                )}
              </Panel>
              <Panel title={t('recent')} extra={<Link href={go('queue')}>↗</Link>}>
                {table(
                  ['at', 'model', 'status'],
                  d.recent.map((r) => [
                    date(r.at),
                    name(r.model),
                    <Link href={go('queue', '&q=' + r.id)} data-state={r.status}>
                      {t(String(r.status))}
                    </Link>,
                  ]),
                )}
              </Panel>
            </div>
          </>
        );
      case 'health':
        return (
          <>
            {alerts}
            <Panel
              title={t('resources')}
              extra={<small>{d.notifications ? 'Telegram' : t('notify')}</small>}
            >
              <Grid
                items={[
                  'cpu',
                  'ram',
                  'container',
                  'disk',
                  'dbpct',
                  'dbms',
                  'space',
                  'swap',
                  'dbbytes',
                  'rx',
                  'tx',
                  'ffmpeg',
                  'uptime',
                  'balance',
                  'backup',
                ].map((k) => {
                  const v = host[k];
                  return [
                    t(
                      ({ cpu: 'CPU', swap: 'Swap', ffmpeg: 'FFmpeg' } as Record<string, string>)[k] || k,
                    ),
                    k === 'balance'
                      ? state.balance?.value
                      : k === 'backup'
                        ? date(inventory?.backup)
                        : v == null
                          ? '—'
                          : ['space', 'swap', 'dbbytes', 'rx', 'tx'].includes(k)
                            ? size(v)
                            : k === 'uptime'
                              ? Math.floor(num(v) / 60) + ' min'
                              : k === 'dbms'
                                ? v + ' ms'
                                : k === 'ffmpeg'
                                  ? v
                                  : v + '%',
                  ];
                })}
              />
            </Panel>
            <div className={styles.pair}>
              {chart('resources', ['cpu', 'ram', 'disk'], d.samples)}
              <Panel title={t('services')} extra={<Link href="/admin/telemetry">↗</Link>}>
                {table(
                  ['service', 'total', 'serviceRate', 'P95 (ms)', 'at'],
                  d.services.map((x) => [
                    x.service==='Kie balance'?t('serviceBalance'):x.service,
                    x.total,
                    pct(num(x.done), num(x.total)),
                    x.p95,
                    date(x.at),
                  ]),
                )}
              </Panel>
            </div>
            <div className={styles.pair}>
              {history}
              <Panel title={t('harvest')}>{rows(['at', 'status', 'added'], d.runs)}</Panel>
            </div>
          </>
        );
      case 'models':
        return (
          <>
            <Panel
              title={t('models')}
              extra={
                <small>
                  {models.length} / {catalog.length}
                </small>
              }
            >
              {table(
                [
                  'model',
                  'base',
                  'total',
                  'success',
                  'failed',
                  'pending',
                  'seconds',
                  'P95 (s)',
                  'credits',
                  'returned',
                  'cost',
                  'action',
                ],
                [...catalog]
                  .sort(
                    (a, b) =>
                      num(models.find((m) => m.model === b.id)?.total) -
                      num(models.find((m) => m.model === a.id)?.total),
                  )
                  .map((c) => {
                    const r = models.find((m) => m.model === c.id) || {};
                    return [
                      <Link href={go('queue', '&model=' + c.id)}>{c.name} ↗</Link>,
                      c.base,
                      num(r.total),
                      pct(num(r.done), num(r.done) + num(r.failed)),
                      num(r.failed),
                      num(r.pending),
                      r.seconds,
                      r.p95,
                      num(r.credits),
                      num(r.returned),
                      usd(estimatedCost(num(r.credits))),
                      <div className={styles.line}>
                        {toggle('pause', c.id, c.paused, c.paused ? 'resume' : 'pause')}
                        {c.base < 110 &&
                          !c.paused &&
                          toggle('feature', c.id, c.featured, c.featured ? 'unfeature' : 'feature')}
                      </div>,
                    ];
                  }),
              )}
            </Panel>
            <Panel title={t('reason')}>{rows(['model', 'reason', 'total'], s.reasons || [])}</Panel>
            <Panel title={t('resolution') + ' / ' + t('duration')}>
              {rows(['model', 'resolution', 'duration', 'total'], s.sizes || [])}
            </Panel>
          </>
        );
      case 'growth':
        return (
          <>
            <Grid
              items={[
                [t('online'), s.online],
                ['DAU', s.dau],
                ['WAU', s.wau],
                ['MAU', s.mau],
              ]}
            />
            <p>
              {t('tracking')} · {date(s.tracking)}
            </p>
            <div className={styles.pair}>
              <Panel title={t('funnel')}>
                {['visit', 'Studio', 'intent', 'render', 'pricing', 'payment'].map((k, i) => {
                  const count = s.funnel[i];
                  return (
                    <div className={styles.bar} key={k}>
                      <span>{t(k)}</span>
                      <div>
                        <i style={{ width: pct(count, s.funnel[0]) }} />
                      </div>
                      <b>{count}</b>
                      <small>{pct(count, s.funnel[0])}</small>
                    </div>
                  );
                })}
              </Panel>
              {chart('users', ['users', 'signups'])}
            </div>
            <div className={styles.pair}>
              <Panel title={t('features')}>
                {rows(['name', 'total', 'users', 'payers'], s.features || [])}
              </Panel>
              <Panel title={t('retention')}>
                {table(
                  ['D+', 'eligible', 'retained', 'rate'],
                  (s.retention || []).map((r) => [
                    r.days,
                    r.eligible,
                    r.retained,
                    pct(num(r.retained), num(r.eligible)),
                  ]),
                )}
              </Panel>
            </div>
            <Panel title={t('sourcesWeb')}>
              {rows(['subject', 'kind', 'total', 'visit'], s.sources || [])}
            </Panel>
          </>
        );
      case 'finance':
        return (
          <>
            <Grid
              items={[
                [t('revenue'), usd(num(cur.revenue))],
                [t('cost'), usd(totalCost(cur))],
                [t('profit'), usd(num(cur.revenue) - totalCost(cur))],
                [t('payers'), num(cur.payers)],
                ['MRR', usd(num(s.mrr))],
                ['ARR', usd(num(s.mrr) * 12)],
                [t('outstanding'), usd(estimatedCost(num(s.outstanding)))],
                [t('cancellations'), s.cancellations],
              ]}
            />
            <div className={styles.pair}>
              {chart('finance', ['revenue', 'cost'])}
              <Panel title={t('finance')} extra={<Link href="/admin/billing">{t('money')} ↗</Link>}>
                {table(
                  ['kind', 'USD / ' + t('users')],
                  [
                    ...['subscriptions', 'packs', 'renewals', 'llm'].map((k) => [
                      k === 'llm' ? 'LLM' : t(k),
                      usd(num(cur[k])),
                    ]),
                    ['Kie', usd(estimatedCost(num(cur.credits)))],
                    [t('fees'), usd((num(cur.revenue) * num(conf.fees)) / 100)],
                    [t('firstPay'), s.firstpay],
                    [t('repeatPay'), s.repeatpay],
                  ],
                )}
              </Panel>
            </div>
            <Panel title={t('assume')}>
              <form
                className={styles.line}
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  void act(
                    'costs',
                    { costs: Object.fromEntries([...form].map(([k, v]) => [k, Number(v)])) },
                    true,
                    'save',
                  );
                }}
              >
                {['hosting', 'storage', 'search', 'fees'].map((k) => (
                  <label key={k}>
                    {t(k === 'search' ? 'searchCost' : k)}
                    <input
                      name={k}
                      type="number"
                      placeholder="—"
                      min="0"
                      max={k === 'fees' ? 100 : 1000000}
                      step=".01"
                      defaultValue={String(conf[k] ?? '')}
                    />
                  </label>
                ))}
                <button disabled={working}>{t('save')}</button>
              </form>
              <p>{t('estimate')}</p>
            </Panel>
            <Panel title={t('plans')}>{rows(['plan', 'total', 'revenue'], s.plans || [])}</Panel>
          </>
        );
      case 'storage':
        return (
          <>
            <Panel
              title={t('storage') + ' · ' + date(inventory?.at)}
              extra={button('inventory', () => act('inventory', {}, false))}
            >
              {inventory?.partial && <p>{t('partial')}</p>}
              <Grid
                items={[
                  [t('bytes'), size(inventory?.bytes)],
                  [t('objects'), inventory?.objects],
                  [t('added') + ' · 24h', size(inventory?.added)],
                  [t('due'), size(inventory?.due)],
                  [t('deleted') + ' · 24h', d.cleanup.deleted || 0],
                  [t('cleanup'), date(d.cleanup.at)],
                  [t('backup'), date(inventory?.backup)],
                  [t('storageErrors') + ' · 24h', d.storage.errors],
                ]}
              />
            </Panel>
            <div className={styles.pair}>
              <Panel title="Cloudflare R2">
                {table(
                  ['kind', 'objects', 'bytes'],
                  Object.entries(inventory?.groups || {}).map(([k, v]) => [
                    k.startsWith('video') && k !== 'videos'
                      ? t('videos') + ' · ' + k.slice(5) + 'd'
                      : t(k),
                    v.objects,
                    size(v.bytes),
                  ]),
                )}
              </Panel>
              {history}
            </div>
          </>
        );
      case 'seo': {
        const research = state.research;
        const entries = new Map((s.entries || []).map(r => [r.subject,r]));
        const saved = new Set((s.savedIdeas || []).map(r => r.url));
        const segments = new Map((s.briefs || []).map((row) => [row.subject, row]));
        const industryRows = Object.entries(industryWorkflows).flatMap(([key, guide]) =>
          ['photo', 'motion'].map((shot) => {
            const subject = briefSubject(key, shot);
            const entry = segments.get(subject);
            segments.delete(subject);
            return {
              visit: 0, uploads: 0, intent: 0, renders: 0, newbuyers: 0, ...entry,
              subject: storeText(locale, guide.store).title + ' · ' + t(shot === 'motion' ? 'video' : 'image'),
            };
          }),
        );
        return (
          <>
            <Panel title={t('researchTitle')} extra={<button disabled={working} onClick={() => void act('research', {}, false)}>
              {working ? '…' : t('researchScan')}
            </button>}>
              {!research ? <p>{t('researchEmpty')}</p> : <>
                <p className="mb-2 text-xs">{date(research.at)} · {t('researchScope')}</p>
                <Grid items={[
                  [t('researchPages'), research.tracked],
                  [t('researchAdded'), research.added.length],
                  [t('researchDrafts'), research.drafts.length],
                  [t('researchImported'), research.imported],
                ]} />
                <div className="my-3 flex flex-wrap gap-2 text-xs">
                  {Object.entries(research.origins).map(([host,count]) =>
                    <span key={host} className="rounded-lg bg-stone-100 px-2 py-1">{host} · {count}</span>)}
                </div>
                {!!research.failed.length && <p className="break-all text-xs text-amber-800">{t('researchFailed')} {research.failed.join(' · ')}</p>}
                {!!research.added.length && <details className="mt-2 text-xs">
                  <summary className="cursor-pointer">{t('researchAdded')}</summary>
                  {research.added.map(url=><a className="block break-all py-1 underline" key={url} href={url} target="_blank" rel="noreferrer">{url}</a>)}
                </details>}
              </>}
            </Panel>
            <Panel title={t('editorTitle')} extra={<small>{date(state.editorialRun?.at)}</small>}>
              <p className="mb-3 text-xs">{t('editorRules')}</p>
              {state.editorialRun && <Grid items={[
                [t('editorScanned'), state.editorialRun.pending],
                [t('editorLive'), state.editorialRun.live],
                [t('editorHeld'), state.editorialRun.held],
                [t('editorErrors'), state.editorialRun.errors],
              ]}/>}
              <div className="mt-2 max-h-[30rem] overflow-y-auto">
                {(s.reviews || []).map(r => <div key={String(r.id)} className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 py-3">
                  <div className="min-w-0 flex-1 text-sm">
                    <strong className={r.status === 'live' ? 'text-emerald-700' : 'text-amber-800'}>
                      {t(r.status==='live'?'editorLive':r.status==='held'?'editorHeld':'editorWithdrawn')}
                    </strong>{' · '}
                    {r.status === 'live' ? <a className="underline" target="_blank" rel="noreferrer" href={String(r.href)}>{r.title} ↗</a> : r.title}
                    <p className="my-1 break-words text-xs">{r.reason}</p>
                    <small>{date(r.at)} · {r.model}</small>
                  </div>
                  {r.status==='live' && <button disabled={working} onClick={()=>void act('withdrawPublication',{id:r.id})}>
                    {t('withdrawPublication')}
                  </button>}
                </div>)}
              </div>
            </Panel>
            {research && <Panel title={t('researchDrafts')}>
              <p className="mb-3 text-xs">{t('researchMethod')}</p>
              {research.drafts.map(draft => {
                const e = entries.get(draft.target);
                return <details key={draft.target} className="border-t border-stone-200 py-3">
                  <summary className="cursor-pointer text-sm font-semibold">
                    {draft.keyword} · {t(draft.existing ? 'researchUpdate' : 'researchNew')} · {draft.evidence.length} {t('researchDomains')}
                    {draft.fresh > 0 && <strong className="ml-2 text-emerald-700">+{draft.fresh}</strong>}
                  </summary>
                  <div className="my-2 break-all text-xs">
                    {draft.existing ? <a href={draft.target} className="underline" target="_blank" rel="noreferrer">{draft.target}</a> : draft.target}
                    {draft.existing && <div className="mt-2 flex flex-wrap gap-3">{['visit','uploads','intent','renders','newbuyers'].map(k =>
                      <span key={k}>{t(k)} · {e?.[k] ?? 0}</span>)}</div>}
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">{draft.evidence.map(u=>
                    <a key={u} href={u} className="underline" target="_blank" rel="noreferrer">{new URL(u).hostname} ↗</a>)}</div>
                  <div className="my-3 whitespace-pre-line rounded-lg bg-stone-50 p-3 text-sm">{draft.draft}</div>
                  <a className="text-xs underline" href={'data:text/markdown;charset=utf-8,'+encodeURIComponent(draft.draft)}
                    download={draft.target.split('/').pop()+'.md'}>{t('researchDownload')}</a>
                </details>;
              })}
            </Panel>}
            {research && <Panel title={t('researchIdeas')} extra={<Link href="/admin/playbooks?status=draft">{t('researchReview')} ↗</Link>}>
              <p className="mb-2 text-xs">{t('researchNote')}</p>
              <div className="max-h-96 overflow-y-auto">
                {research.ideas.map(row=><details key={row.url} className="border-t border-stone-200 py-2 text-sm">
                  <summary className="cursor-pointer break-words">{row.title} · {row.asset ? 'CC0' : new URL(row.url).hostname}</summary>
                  <p className="my-2">{row.prompt}</p>
                  <a className="mr-4 underline" href={row.url} target="_blank" rel="noreferrer">{t('researchSource')} ↗</a>
                  {saved.has(row.url) ? <span>{t('researchSaved')}</span> :
                    !row.asset && <button disabled={working} onClick={()=>void act('saveIdea',{idea:row.url},false)}>{t('researchSave')}</button>}
                </details>)}
              </div>
            </Panel>}
            <Panel title={t('briefPerformance')}>
              <p className="mb-3 text-xs">{t('briefMethod')}</p>
              {rows(['subject', 'visit', 'uploads', 'intent', 'renders', 'newbuyers'], [...industryRows, ...segments.values()])}
            </Panel>
            <Panel title={t('playbooks')}>
              {rows(['subject', 'total', 'users', 'remixes', 'renders', 'payers'], s.content || [])}
            </Panel>
            <div className={styles.pair}>
              {['view', 'search', 'notFound'].map((k, i) => (
                <Panel key={k} title={t(['pages', 'keywords', '404'][i])}>
                  {rows(
                    k === 'search' ? ['subject', 'total', 'emptySearch'] : ['subject', 'total'],
                    (s.pages || [])
                      .filter((r) => r.kind === k)
                      .map((r) => ({ ...r, emptySearch: r.empty })),
                  )}
                </Panel>
              ))}
              <Panel
                title="Google Analytics 4"
                extra={state.ga4 && <small>{state.ga4.startDate} – {state.ga4.endDate}</small>}
              >
                {state.ga4 ? (
                  rows(['subject', 'gaActive', 'gaViews'], state.ga4.rows)
                ) : (
                  <p>{t('noConfig')}</p>
                )}
              </Panel>
              <Panel
                title="Google Search Console"
                extra={
                  state.gsc && (
                    <small>
                      {state.gsc.startDate} – {state.gsc.endDate}
                    </small>
                  )
                }
              >
                {state.gsc ? (
                  rows(['subject', 'clicks', 'impressions'], state.gsc.rows)
                ) : (
                  <p>{t('noConfig')}</p>
                )}
              </Panel>
            </div>
          </>
        );
      }
      case 'audit':
        return (
          <Panel title={t('audit')}>
            {table(
              ['at', 'actor', 'action', 'subject', 'value'],
              reports.map((r) => [
                date(r.at),
                r.actor,
                t(String(r.subject)),
                r.data.target,
                JSON.stringify(r.data.value ?? '—'),
              ]),
            )}
          </Panel>
        );
      case 'reports':
        return (
          <>
            <Panel title={t('opsDesk')}>
              <form className={styles.line} onSubmit={e=>{e.preventDefault();const q=String(new FormData(e.currentTarget).get('question')||'').trim();if(q)void consult('custom',q)}}>
                <input name="question" className="flex-1" required maxLength={450} placeholder={t('opsQuestion')}/>
                <button disabled={working}>{t('opsAsk')}</button>
                {button('opsPortrait',()=>consult('personas'))}
                {button('opsNeeds',()=>consult('conversations'))}
                {button('opsReview',()=>consult('health'))}
              </form>
              <p>{t('opsDefinition')}</p>
            </Panel>
            {d.reports.slice(0,1).map(r=><Panel key={String(r.at)} title={String(r.title)+' · '+date(r.at)}><p style={{whiteSpace:'pre-wrap'}}>{r.body}</p></Panel>)}
            <div className={styles.pair}>
              <Panel title={t('opsSegments')}>{table(['kind','users','opsRepeat','opsBuyers','images','videos','failed'],d.segments30d.map(r=>[t(String(r.segment)),r.users,r.repeat,r.buyers,r.images,r.videos,r.failed]))}</Panel>
              <Panel title={t('opsIntents')}>{table(['kind','users','opsParts'],d.intents30d.map(r=>[t(String(r.category)),r.users,r.parts]))}</Panel>
            </div>
            <Panel title={t('opsFeedback')}>
              <Link href="/admin/kb">{t('opsMissing')} · {d.covers.missing} / {d.covers.total} ↗</Link>
              {d.failures24h.map(r=><p key={String(r.model)}><Link href={'/admin?view=queue&status=failed&model='+encodeURIComponent(String(r.model))}>{t('opsFailed')} · {r.model} · {r.failed} / {r.attempts} ↗</Link></p>)}
            </Panel>
            <Panel title={t('reports')} extra={button('analyze', () => act('analyze', { locale }))}>
              <p>{t('reportsHint')}</p>
              {table(
                ['reportDay', 'users', 'signups', 'images', 'videos', 'failed', 'revenue'],
                reports.map((r) => {
                  const a = r.data.stats?.find((x) => x.period === 'current') || {};
                  return [
                    r.subject,
                    num(a.users),
                    num(a.signups),
                    num(a.images),
                    num(a.videos),
                    num(a.failed),
                    usd(num(a.revenue)),
                  ];
                }),
              )}
            </Panel>
            {d.reports.slice(1).map((r, i) => (
              <Panel key={i} title={String(r.title)}>
                <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
              </Panel>
            ))}
          </>
        );

      case 'queue': {
        const list = d.tasks.slice(0, 50);
        function download() {
          const keys = Object.keys(list[0]);
          const csv = [keys, ...list.map((r) => keys.map((k) => String(r[k] ?? '')))]
            .map((row) =>
              row
                .map((raw) => {
                  const v = raw.replaceAll('\u0000', '');
                  return '"' + (/^[\s\u0000-\u001f]*[=+@|-]|^[\t\r]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"';
                })
                .join(','),
            )
            .join('\r\n');
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' }));
          a.download = 'tasks-' + (page + 1) + '.csv';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }
        return (
          <Panel
            title={t('queue')}
            extra={
              <button disabled={!list.length || busy} onClick={download}>
                <Download size={14} />
                {t('export')}
              </button>
            }
          >
            <div className={styles.line}>
              <input
                placeholder={t('search')}
                value={q}
                onChange={(e) => {
                  setPage(0);
                  setQ(e.target.value);
                }}
              />
              <select
                value={status}
                onChange={(e) => {
                  setPage(0);
                  setStatus(e.target.value);
                }}
              >
                {['', 'pending', 'processing', 'completed', 'failed'].map((k) => (
                  <option value={k} key={k}>
                    {t(k || 'all')}
                  </option>
                ))}
              </select>
              {model &&
                button(model + ' ×', () => {
                  setModel('');
                  setPage(0);
                })}
              <button disabled={!page} onClick={() => setPage(page - 1)}>
                {t('prev')}
              </button>
              {page + 1}
              <button disabled={d.tasks.length <= 50} onClick={() => setPage(page + 1)}>
                {t('next')}
              </button>
            </div>
            {table(
              [
                'at',
                'user',
                'model',
                'status',
                'taskTime',
                'credits',
                'returned',
                'reason',
                'action',
                'ID',
                'provider',
                'callback',
                'debit',
              ],
              list.map((r) => [
                date(r.at),
                <Link href={nav('user') + '&id=' + encodeURIComponent(String(r.uid))}>{r.email}</Link>,
                <Link prefetch={false} href={'/admin/creations?task='+encodeURIComponent(String(r.id))}>{r.model} ↗<br/>{t('viewCreation')}</Link>,
                <b data-state={r.status}>{t(String(r.status))}</b>,
                r.seconds,
                r.credits,
                r.refunded ? r.credits : '—',
                r.reason,
                ['pending', 'processing'].includes(String(r.status)) &&
                  button('sync', () => act('sync', { id: r.id })),
                r.id,
                r.provider,
                date(r.callback),
                r.debit,
              ]),
            )}
          </Panel>
        );
      }
      case 'user': {
        const u = d.person;
        if (!u) return <p className={styles.empty}>{t('empty')}</p>;
        return (
          <>
            <Panel
              title={String(u.name || u.email)}
              extra={<Link href="/admin/users">{t('users')} ↗</Link>}
            >
              <p>
                {u.email} · {id}　<Link prefetch={false} href={'/admin/creations?uid='+encodeURIComponent(id)}>{t('creations')} ↗</Link>
              </p>
              <Grid
                items={[
                  [t('joined'), date(u.joined)],
                  [t('seen'), date(u.seen)],
                  [t('plan'), u.plan, date(u.expires)],
                  [t('revenue'), usd(num(u.revenue)), 'Kie ≈ ' + usd(estimatedCost(num(u.credits)))],
                ]}
              />
              <form
                className={styles.line}
                onSubmit={(e) => {
                  e.preventDefault();
                  void act('note', { id, note: new FormData(e.currentTarget).get('note') }, false);
                }}
              >
                <input
                  name="note"
                  placeholder={t('note')}
                  maxLength={500}
                  defaultValue={String(u.note || '')}
                />
                <button disabled={working}>{t('save')}</button>
                {toggle('test', id, !!u.test, u.test ? 'untest' : 'test')}
                {toggle('suspend', id, !!u.suspended, u.suspended ? 'resume' : 'suspend')}
              </form>
            </Panel>
            <div className={styles.pair}>
              <Panel title={t('credits')}>
                {table(
                  ['kind', 'credits', 'expires'],
                  d.grants.map((r) => [t(String(r.kind)), r.credits, date(r.expires)]),
                )}
              </Panel>
              <Panel title={t('models')}>{rows(['model', 'total', 'done'], d.models)}</Panel>
            </div>
            <Panel title={t('dirLogins')}>
              {table(['at','dirMethod','dirDevice','dirCountry'], d.logins.map(r => [
                date(r.at), t(String(r.method || 'dirUnknown')), t(String(r.device || 'dirUnknown')), r.country || '—',
              ]))}
            </Panel>
            <div className={styles.pair}>
              <Panel title={t('dirOrders')}>
                {table(['at','dirOrder','dirPaid'], d.orders.map(r => [date(r.at),r.reference,usd(num(r.usd))]))}
              </Panel>
              <Panel title={t('dirLedger')}>{rows(['at','kind','credits'], d.ledger)}</Panel>
            </div>
            <Panel title={t('history')}>{rows(['at', 'kind', 'subject'], d.timeline)}</Panel>
          </>
        );
      }
      default:
        return <Link href="/admin">{t('overview')}</Link>;
    }
  }
  return (
    <div className={styles.desk}>
      <div className={styles.top}>
        <h1>{t(mode)}</h1>
        <div className={styles.line}>
          <label>
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
            {t('auto')} · 60s
          </label>
          <button disabled={busy} onClick={() => reload((n) => n + 1)}>
            <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />
            {t('refresh')}
          </button>
        </div>
      </div>
      {mode !== 'user' && (
        <div className={styles.line}>
          {['live', 'today', 'yesterday', '7', '30', 'custom'].map((k) => (
            <button
              key={k}
              aria-pressed={period === k}
              onClick={() => {
                setPeriod(k);
                setPage(0);
              }}
            >
              {t(k === '7' ? 'week' : k === '30' ? 'month' : k)}
            </button>
          ))}
          {period === 'custom' && (
            <>
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(0);
                }}
              />
              –
              <input
                type="date"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(0);
                }}
              />
            </>
          )}
          <small>UTC+8</small>
          {showInternal && (
            <label>
              <input
                type="checkbox"
                checked={internal}
                onChange={(e) => {
                  setInternal(e.target.checked);
                  setPage(0);
                }}
              />
              {t('internal')}
            </label>
          )}
        </div>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {data ? render(data) : !error && <Loader2 className="animate-spin mx-auto my-16" />}
    </div>
  );
}
