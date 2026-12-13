'use client';

import { useReducer, useEffect, useState } from 'react';
import { Search, Loader2, X, Plus, Minus, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { opsText } from '@/lib/i18n/ui-extra';
import { useLocale } from '@/components/LocaleProvider';

type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  verified: boolean;
  isAdmin: boolean;
  joined: string;
  providers: string | null;
  login: string | null;
  method: string | null;
  seen: string | null;
  frequency: number;
  sessions: number;
  recent: boolean;
  source: string | null;
  country: string | null;
  tier: string;
  plan: string | null;
  amount: number | null;
  interval: string | null;
  balance: number;
  paid: number;
  tasks: number;
};
type Result = { users: AdminUserRow[]; total: number; recent: number; today: number; valid: number };
const filters = {
  tier: { '': 'dirAll', member: 'dirMember', pack: 'dirPack', free: 'dirFree' },
  activity: {
    '': 'dirActivity',
    recent: 'dirRecent',
    today: 'dirToday',
    week: 'dirWeek',
    valid: 'dirValid',
    missing: 'dirMissing',
  },
  provider: { '': 'dirProviders', google: 'google', credential: 'credential' },
  sort: {
    '': 'dirNew',
    old: 'dirOld',
    login: 'dirLogin',
    seen: 'dirSeen',
    paid: 'dirPaid',
    balance: 'dirBalance',
    tasks: 'dirTasks',
  },
};
const control =
  'rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-40 hover:border-stone-400';
const secondary = 'mt-1 text-xs text-stone-500';

export default function AdminUsersPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const t = (key: string) => opsText(locale, key);
  const date = (value: string | null) =>
    value
      ? new Date(value).toLocaleString(isZh ? 'zh-CN' : 'en-GB', {
          timeZone: 'Asia/Shanghai',
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : t('dirUnknown');
  const [query, setQuery] = useState({
    page: '1',
    limit: '50',
    q: '',
    tier: '',
    activity: '',
    provider: '',
    sort: '',
  });
  const update = (patch: Partial<typeof query>) =>
    setQuery((prev) => ({ ...prev, page: '1', ...patch }));
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, refresh] = useReducer((v: number) => v + 1, 0);
  const url = '/api/admin/users?' + new URLSearchParams(query);
  const page = Number(query.page);
  const pages = Math.max(1, Math.ceil((result?.total || 0) / Number(query.limit)));
  const [q, setQ] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    setResult(null);
    fetch(url, { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data: Result = await res.json();
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [url, version]);
  const [notice, setNotice] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // Credit Adjustment Modal
  const [creditTarget, setCreditTarget] = useState<AdminUserRow | null>(null);
  const [creditAction, setCreditAction] = useState<'grant_credits' | 'deduct_credits'>('grant_credits');
  const [creditAmount, setCreditAmount] = useState('500');
  const [validDays, setValidDays] = useState('90');
  const [creditDesc, setCreditDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditTarget) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: creditAction,
          userId: creditTarget.id,
          amount: Number(creditAmount),
          validDays: validDays ? Number(validDays) : undefined,
          description: creditDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Operation failed');
      setNotice({
        type: 'ok',
        text: isZh
          ? `已更新 ${creditTarget.email} 余额为 ${data.balance.toLocaleString()} 积分`
          : `Updated ${creditTarget.email} balance to ${data.balance.toLocaleString()} credits`,
      });
      setCreditTarget(null);
      setCreditDesc('');
      refresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAdmin = async (u: AdminUserRow) => {
    setNotice(null);
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: u.id, makeAdmin: !u.isAdmin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice({ type: 'err', text: data.error || 'Role update failed' });
      return;
    }
    setNotice({
      type: 'ok',
      text: isZh
        ? `已${!u.isAdmin ? '授予' : '取消'} ${u.email} 管理员权限`
        : `${!u.isAdmin ? 'Granted' : 'Revoked'} admin role for ${u.email}`,
    });
    refresh();
  };

  return (
    <div className="min-w-0 space-y-4 text-stone-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t('directory')}</h1>
        <div className="flex gap-2">
          <button className={control} onClick={refresh}>
            {t('dirReload')}
          </button>
          <a className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white" href={url + '&export=csv'}>
            {t('dirExport')}
          </a>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(['total', 'today', 'recent', 'valid'] as const).map((k, i) => (
          <div key={k} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="text-xs text-stone-500">
              {t(['dirTotal', 'dirToday', 'dirRecent', 'dirValid'][i])}
            </div>
            <strong className="mt-1 block text-2xl tabular-nums">
              {result?.[k].toLocaleString() ?? '—'}
            </strong>
          </div>
        ))}
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: q.trim() });
        }}
      >
        <input
          className={control + ' min-w-48 flex-1'}
          maxLength={150}
          type="search"
          placeholder={t('dirSearch')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (!e.target.value) update({ q: '' });
          }}
        />
        <button className={control} aria-label={t('dirFind')}>
          <Search size={16} />
        </button>
        {(Object.keys(filters) as (keyof typeof filters)[]).map((k) => (
          <select
            key={k}
            className={control}
            aria-label={t(k === 'sort' ? 'dirSort' : filters[k][''])}
            value={query[k]}
            onChange={(e) => update({ [k]: e.target.value, q: q.trim() })}
          >
            {Object.entries(filters[k]).map(([v, l]) => (
              <option key={v} value={v}>
                {t(l)}
              </option>
            ))}
          </select>
        ))}
      </form>
      <p className={secondary}>{t('dirHelp')}</p>
      {notice && (
        <p role="status" className={notice.type === 'ok' ? 'text-green-700' : 'text-red-700'}>
          {notice.text}
        </p>
      )}
      <div className="max-h-[68vh] overflow-auto rounded-xl border border-stone-200 bg-white">
        <table className="w-full whitespace-nowrap text-left text-sm tabular-nums">
          <thead className="sticky top-0 z-10 bg-stone-100 text-xs text-stone-600">
            <tr>
              {['dirUser', 'dirLogin', 'dirSeen', 'dirJoin', 'dirTier', 'dirBalance', 'dirActions'].map(
                (k) => (
                  <th key={k} className="p-3">
                    {t(k)}
                    {k === 'dirBalance' && ' / ' + t('dirTasks')}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {result?.users.map((u) => (
              <tr key={u.id} className="hover:bg-amber-50/40">
                <td className="p-3">
                  <Link
                    prefetch={false}
                    href={'/admin?view=user&id=' + encodeURIComponent(u.id)}
                    className="block max-w-64 truncate font-semibold underline decoration-stone-300 underline-offset-4"
                  >
                    {u.name || u.email} ↗
                  </Link>
                  <div className="mt-1 max-w-64 truncate" title={u.email}>
                    {u.email}{' '}
                    {u.verified && (
                      <CheckCircle2
                        aria-label={t('dirVerified')}
                        className="inline text-green-700"
                        size={13}
                      />
                    )}
                  </div>
                  <div className={secondary}>
                    {u.isAdmin && <strong>{t('dirAdmin')} · </strong>}
                    {u.providers?.split(',').map(t).join(' / ') || '—'}
                  </div>
                </td>
                <td className="p-3">
                  {date(u.login)}
                  <div className={secondary}>
                    {u.method && t(u.method) + ' · '}
                    {t('dirCount')} {u.frequency}
                  </div>
                </td>
                <td className="p-3">
                  {u.recent && (
                    <span
                      title={t('dirRecent')}
                      className="mr-1 inline-block size-2 rounded-full bg-emerald-500"
                    />
                  )}
                  {date(u.seen)}
                  <div className={secondary}>
                    {t('dirSessions')} {u.sessions}
                  </div>
                </td>
                <td className="p-3">
                  {date(u.joined)}
                  <div className={secondary + ' max-w-48 truncate'} title={u.source || ''}>
                    {u.source === 'directVisit' ? t(u.source) : u.source || '—'} · {u.country || '—'}
                  </div>
                </td>
                <td className="p-3">
                  {u.plan || t(filters.tier[u.tier as keyof typeof filters.tier])}
                  {u.amount != null && (
                    <div className={secondary}>
                      ${(u.amount / 100).toFixed(2)}/{u.interval}
                    </div>
                  )}
                  <div className={secondary}>
                    {t('dirPaid')} ${u.paid.toFixed(2)}
                  </div>
                </td>
                <td className="p-3">
                  {u.balance.toLocaleString()} / {u.tasks.toLocaleString()}
                </td>
                <td className="p-3">
                  <button
                    className="block underline"
                    onClick={() => {
                      setCreditTarget(u);
                      setCreditAction('grant_credits');
                      setCreditAmount('500');
                      setCreditDesc('');
                      setValidDays('90');
                    }}
                  >
                    {t('dirAdjust')}
                  </button>
                  <button
                    className={secondary}
                    onClick={() => {
                      if (
                        window.confirm(t(u.isAdmin ? 'dirRevoke' : 'dirGrant') + ' · ' + u.email + '?')
                      )
                        void toggleAdmin(u);
                    }}
                  >
                    {t(u.isAdmin ? 'dirRevoke' : 'dirGrant')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!result?.users.length && (
          <div className="flex justify-center p-8">
            {failed ? t('dirError') : result ? t('dirEmpty') : <Loader2 className="animate-spin" />}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
        <select
          className={control}
          value={query.limit}
          aria-label={t('dirSize')}
          onChange={(e) => update({ limit: e.target.value })}
        >
          {[20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {t('dirSize')} {n}
            </option>
          ))}
        </select>
        <button
          className={control}
          disabled={page <= 1}
          onClick={() => update({ page: String(page - 1) })}
        >
          {t('dirPrev')}
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update({ page: String(new FormData(e.currentTarget).get('page')) });
          }}
        >
          <input
            key={page}
            type="number"
            name="page"
            required
            aria-label={t('dirPage')}
            defaultValue={page}
            min={1}
            max={pages}
            className={control + ' w-20'}
          />{' '}
          / {result ? pages : '—'}
        </form>
        <button
          className={control}
          disabled={page >= pages}
          onClick={() => update({ page: String(page + 1) })}
        >
          {t('dirNext')}
        </button>
      </div>
      {/* Credit Adjustment Modal */}
      {creditTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#E7E4DC] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#141413]">
                  {isZh ? '调整用户积分' : 'Adjust User Credits'}
                </h2>
                <p className="font-mono text-[11px] text-[#666259]">
                  {creditTarget.email} · {isZh ? '当前余额' : 'Current'}:{' '}
                  <strong>{creditTarget.balance.toLocaleString()}</strong>
                </p>
              </div>
              <button
                onClick={() => setCreditTarget(null)}
                className="rounded-lg p-1 text-[#7A756A] hover:bg-[#F5F3ED]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreditSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] p-1">
                <button
                  type="button"
                  onClick={() => setCreditAction('grant_credits')}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 font-bold ${
                    creditAction === 'grant_credits' ? 'bg-[#141413] text-[#FACC15]' : 'text-[#5C584F]'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isZh ? '发放积分' : 'Grant Credits'}
                </button>
                <button
                  type="button"
                  onClick={() => setCreditAction('deduct_credits')}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 font-bold ${
                    creditAction === 'deduct_credits' ? 'bg-rose-600 text-white' : 'text-[#5C584F]'
                  }`}
                >
                  <Minus className="h-3.5 w-3.5" />
                  {isZh ? '扣减积分' : 'Deduct Credits'}
                </button>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#3D3A33]">
                  {isZh ? '积分数量' : 'Credit Amount'}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-sm font-bold focus:border-[#141413] focus:bg-white focus:outline-none"
                />
              </div>

              {creditAction === 'grant_credits' && (
                <div>
                  <label className="mb-1 block font-semibold text-[#3D3A33]">
                    {isZh ? '有效天数（留空表示永久）' : 'Valid Days (blank = never expires)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={validDays}
                    onChange={(e) => setValidDays(e.target.value)}
                    placeholder="90"
                    className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-[#3D3A33]">
                  {isZh ? '备注原因（写入流水）' : 'Reason / Ledger Note'}
                </label>
                <input
                  value={creditDesc}
                  onChange={(e) => setCreditDesc(e.target.value)}
                  placeholder={
                    isZh ? '如：大客户测试赠送 / 补偿积分' : 'e.g., VIP bonus / support compensation'
                  }
                  className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreditTarget(null)}
                  className="rounded-xl border border-[#DFDCD2] bg-white px-4 py-2 font-semibold text-[#4E4A42]"
                >
                  {isZh ? '取消' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-5 py-2 font-bold text-white hover:bg-[#2A2A26] disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isZh ? '确认执行' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
