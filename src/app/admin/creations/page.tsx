'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import { ArrowLeft, Loader2, Search, Copy } from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { opsText } from '@/lib/i18n/ui-extra';
import { MODEL_CATALOG } from '@/lib/ai/model-catalog';
import type { Creation, Entry, Target } from '@/lib/ops/creations';
import styles from '@/components/Operations.module.css';

function useWords() {
  const { locale } = useLocale();
  return {
    t: (key: string) => opsText(locale, key),
    date: (at: string) =>
      new Date(at).toLocaleString(locale, { timeZone: 'Asia/Shanghai', hour12: false }),
  };
}
const modelName = (id: string) => MODEL_CATALOG.find((m) => m.id === id)?.name || id || '—';
const path = '/admin/creations';
function useRecords<T>(body: object | null) {
  const json = JSON.stringify(body);
  const [result, set] = useState<{ key: string; data?: T; error?: string }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (json === 'null') return;
    const control = new AbortController();
    fetch('/api/admin/creations', {
      method: 'POST',
      body: json,
      headers: { 'Content-Type': 'application/json' },
      signal: control.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) throw Error(res.status === 400 ? 'invalid' : 'failedLoad');
        const data = await res.json();
        if (!control.signal.aborted) set({ key: json, data });
      })
      .catch((e) => {
        if (!control.signal.aborted)
          set({ key: json, error: e.message === 'invalid' ? 'invalid' : 'failedLoad' });
      });
    return () => control.abort();
  }, [json, attempt]);
  const { t } = useWords();
  const current = result?.key === json ? result : undefined;
  return {
    data: current?.data,
    placeholder: current?.error ? (
      <p role="alert">
        {t(current.error)} <button onClick={() => retry((n) => n + 1)}>{t('refresh')}</button>
      </p>
    ) : (
      <Loader2 className="mx-auto my-10 animate-spin" />
    ),
  };
}

function Media({ urls, domain, video = false }: { urls: string[]; domain: string; video?: boolean }) {
  const { t } = useWords();
  const [broken, set] = useState<string[]>([]);
  return (
    <div className="flex flex-wrap gap-3">
      {urls.map((url, i) => {
        const fail = () => set((prev) => [...prev, url]);
        if (broken.includes(url)) return <small key={i}>{t('unavailableMedia')}</small>;
        if (!domain || !url.startsWith(domain + '/'))
          return (
            <a key={i} href={url} target="_blank" rel="noreferrer">
              {t('openExternal')} {i + 1} ↗
            </a>
          );
        return video ? (
          <video
            key={i}
            className="max-h-80 max-w-full rounded-xl bg-stone-950"
            controls
            playsInline
            preload="metadata"
            src={url}
            onError={fail}
          />
        ) : (
          <a key={i} href={url} target="_blank" rel="noreferrer">
            <img
              loading="lazy"
              className="max-h-56 rounded-lg object-contain"
              src={url}
              onError={fail}
              alt={t('viewCreation')}
            />
          </a>
        );
      })}
    </div>
  );
}
function Prompt({ body }: { body: string }) {
  const { t } = useWords();
  const [label, setLabel] = useState('copyPrompt');
  return (
    <div className="grid gap-2 rounded-xl bg-stone-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <b>{t('actualPrompt')}</b>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(body);
              setLabel('didCopy');
            } catch {
              setLabel('copyFailed');
            }
          }}
        >
          <Copy size={13} />
          {t(label)}
        </button>
      </div>
      <div className="whitespace-pre-wrap leading-6 [overflow-wrap:anywhere]">{body}</div>
    </div>
  );
}
function Detail({ detail }: { detail: Target }) {
  const { t, date } = useWords();
  const { data: d, placeholder } = useRecords<Creation>({ detail });
  if (!d) return placeholder;
  const renders = [...d.renders].sort((a, b) => Number(b.id === detail.id) - Number(a.id === detail.id));
  return (
    <>
      <section className={styles.panel}>
        <header>
          <h2 className="break-all">{d.title || t('standalone')}</h2>
          {d.uid && <Link href={path + '?uid=' + encodeURIComponent(d.uid)}>{t('viewAll')} ↗</Link>}
        </header>
        <div className="break-all">
          {d.uid ? (
            <Link href={'/admin?view=user&id=' + encodeURIComponent(d.uid)}>{d.email}</Link>
          ) : (
            t('guestBoard')
          )}{' '}
          · {d.sid || detail.id}
        </div>
      </section>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className={styles.panel}>
          <header>
            <h2>
              {t('chatHistory')} · {d.messages.length}
            </h2>
          </header>
          {!d.messages.length && <p>{t('noChat')}</p>}
          <div className="grid max-h-[70vh] grid-cols-1 gap-4 overflow-y-auto">
            {d.messages.map((m) => (
              <article
                key={m.id}
                className={
                  'min-w-0 space-y-2 rounded-xl p-4 [overflow-wrap:anywhere] ' +
                  (m.role === 'user' ? 'bg-amber-50' : 'bg-stone-50')
                }
              >
                <header>
                  <b>{t(m.role === 'user' ? 'rawUser' : 'assistantReply')}</b>
                  <time>{date(m.at)}</time>
                </header>
                {m.review && <small className="font-semibold text-amber-800">{t(m.review)}</small>}
                {m.body && <div className="whitespace-pre-wrap leading-6">{m.body}</div>}
                {m.refs.length > 0 && <Media urls={m.refs} domain={d.domain} />}
                {m.tools.length > 0 && <small>{m.tools.join(' · ')}</small>}
                {!m.body && !m.tools.length && !m.refs.length && <small>{t('messageOnly')}</small>}
                {m.cards.map((c, i) => (
                  <details key={i} className="rounded-lg bg-white p-3">
                    <summary className="cursor-pointer font-semibold">
                      {t('conceptPrompt')} · {c.name} · {c.id}
                    </summary>
                    <div className="mt-2 whitespace-pre-wrap">{c.prompt}</div>
                  </details>
                ))}
              </article>
            ))}
          </div>
        </section>
        <section className={styles.panel}>
          <header>
            <h2>
              {t('outputWork')} · {renders.length}
            </h2>
          </header>
          {!renders.length && <p>{t('empty')}</p>}
          <div className="grid max-h-[70vh] grid-cols-1 gap-5 overflow-y-auto">
            {renders.map((r) => (
              <article
                key={r.id}
                className="grid min-w-0 gap-3 border-b border-stone-200 pb-5 [overflow-wrap:anywhere]"
              >
                <header>
                  <b>{modelName(r.model)}</b>
                  <b data-state={r.status}>{t(r.status)}</b>
                  {r.filtered && <small className="font-semibold text-amber-800">{t('mediaFilter')}</small>}
                  <time>{date(r.at)}</time>
                </header>
                <small>
                  {[
                    r.title,
                    r.card,
                    r.ratio,
                    r.resolution,
                    r.duration ? r.duration + 's' : '',
                    r.credits + ' ' + t('credits'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <Prompt body={r.prompt} />
                {r.refs.length > 0 && (
                  <>
                    <b>{t('sourceMedia')}</b>
                    <Media urls={r.refs} domain={d.domain} video={r.clips} />
                  </>
                )}
                {r.expired ? (
                  <p>{t('workExpired')}</p>
                ) : (
                  <Media urls={r.urls} domain={d.domain} video={r.video} />
                )}
                <small>
                  ID · {r.id}
                  {r.expiry ? ' · ' + t('expires') + ' ' + date(r.expiry) : ''}
                </small>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function Records() {
  const { t, date } = useWords();
  const params = useSearchParams();
  const task = params.get('task'),
    session = params.get('session'),
    uid = params.get('uid') || undefined;
  const initial = task
    ? { kind: 'task' as const, id: task }
    : session
      ? { kind: 'session' as const, id: session }
      : null;
  const [detail, open] = useState<Target | null>(initial);
  const [query, search] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const { data, placeholder } = useRecords<{ list: Entry[]; more: boolean }>(
    initial ? null : { ...query, uid, page },
  );
  return (
    <div className={styles.desk}>
      <div className={styles.top}>
        <h1>{t('creations')}</h1>
        {detail &&
          (initial ? (
            <Link href={path}>← {t('previousList')}</Link>
          ) : (
            <button onClick={() => open(null)}>
              <ArrowLeft size={14} />
              {t('previousList')}
            </button>
          ))}
      </div>
      <p>{t('creationHint')}</p>
      {detail ? (
        <Detail key={detail.kind + detail.id} detail={detail} />
      ) : (
        <>
          <section className={styles.panel}>
            {uid && <Link href={path}>{data?.list[0]?.email || uid} ×</Link>}
            <form
              key={JSON.stringify(query)}
              className={styles.line}
              onSubmit={(e) => {
                e.preventDefault();
                setPage(0);
                search(
                  Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v)) as Record<
                    string,
                    string
                  >,
                );
              }}
              onReset={() => {
                search({});
                setPage(0);
              }}
            >
              <input
                name="q"
                type="search"
                className="min-w-52 flex-1"
                maxLength={200}
                aria-label={t('findCreation')}
                placeholder={t('findCreation')}
                defaultValue={query.q}
              />
              <select name="model" aria-label={t('model')} defaultValue={query.model}>
                <option value="">{t('allModels')}</option>
                {MODEL_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
                <option value="ffmpeg-stitch">FFmpeg</option>
              </select>
              <select name="status" aria-label={t('status')} defaultValue={query.status}>
                {['', 'pending', 'processing', 'completed', 'failed'].map((k) => (
                  <option key={k} value={k}>
                    {t(k || 'allStatus')}
                  </option>
                ))}
              </select>
              <label>
                {t('since')}
                <input name="from" type="date" defaultValue={query.from} />
              </label>
              <label>
                {t('until')}
                <input name="to" type="date" defaultValue={query.to} />
              </label>
              <small>UTC+8</small>
              <button type="submit" aria-pressed="true">
                <Search size={14} />
                {t('findNow')}
              </button>
              <button type="reset">{t('resetFilters')}</button>
            </form>
            {!data ? (
              placeholder
            ) : !data.list.length ? (
              <p className={styles.empty}>{t('empty')}</p>
            ) : (
              <div className={styles.scroll}>
                <table>
                  <thead>
                    <tr>
                      {[
                        'recentActivity',
                        'user',
                        'kind',
                        'chatHistory',
                        'outputWork',
                        'latestModel',
                        'status',
                        'action',
                      ].map((k) => (
                        <th key={k}>{t(k)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.list.map((r) => (
                      <tr key={r.kind + r.id}>
                        <td>{date(r.at)}</td>
                        <td>
                          {r.uid ? (
                            <Link href={path + '?uid=' + encodeURIComponent(r.uid)}>{r.email}</Link>
                          ) : (
                            t('guestBoard')
                          )}
                        </td>
                        <td>{t(r.kind === 'task' ? 'standalone' : 'boardChat')}</td>
                        <td>{r.messages}</td>
                        <td>{r.tasks}</td>
                        <td>{modelName(r.model)}</td>
                        <td data-state={r.status}>{r.status ? t(r.status) : '—'}</td>
                        <td>
                          <button onClick={() => open({ kind: r.kind, id: r.id })}>
                            {t('viewCreation')} ↗
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className={styles.line}>
              <button disabled={!page} onClick={() => setPage(page - 1)}>
                {t('prev')}
              </button>
              {page + 1}
              <button disabled={!data?.more} onClick={() => setPage(page + 1)}>
                {t('next')}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
function Route() {
  const params = useSearchParams();
  return <Records key={params.toString()} />;
}
export default function Page() {
  return (
    <Suspense>
      <Route />
    </Suspense>
  );
}
