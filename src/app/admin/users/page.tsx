'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Coins,
  Shield,
  Loader2,
  X,
  Plus,
  Minus,
  CheckCircle2,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';

type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: string;
  isAdmin: boolean;
  balance: number;
  taskCount: number;
  activeSubscription: {
    planName: string | null;
    status: string;
    amount: number | null;
    interval: string | null;
  } | null;
};

export default function AdminUsersPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // Credit Adjustment Modal
  const [creditTarget, setCreditTarget] = useState<AdminUserRow | null>(null);
  const [creditAction, setCreditAction] = useState<'grant_credits' | 'deduct_credits'>('grant_credits');
  const [creditAmount, setCreditAmount] = useState('500');
  const [validDays, setValidDays] = useState('90');
  const [creditDesc, setCreditDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (search = '') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users?q=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (res.ok) setUsers(data.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    load(q);
  };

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
      await load(q);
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
    await load(q);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#141413]">
            {isZh ? '用户与积分划拨管理' : 'Users & Credits Manager'}
          </h1>
          <p className="mt-0.5 text-xs text-[#666259]">
            {isZh
              ? '管理注册账号、管理员角色以及基于 FIFO 账本的手动充值/扣减积分'
              : 'Manage registered accounts, admin roles, and atomic FIFO credit grants or deductions'}
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A756A]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={isZh ? '搜索邮箱或昵称...' : 'Search email or name...'}
              className="w-60 rounded-xl border border-[#DFDCD2] bg-white py-2 pl-8 pr-3 text-xs focus:border-[#141413] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#141413] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A26]"
          >
            {isZh ? '搜索' : 'Search'}
          </button>
        </form>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            notice.type === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice.text}
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-[#E7E4DC] bg-white">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-[#666259]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
            {isZh ? '加载用户列表...' : 'Loading users...'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase tracking-wider text-[#7A756A]">
                <tr>
                  <th className="px-5 py-3">{isZh ? '用户' : 'User'}</th>
                  <th className="px-4 py-3">{isZh ? '角色' : 'Role'}</th>
                  <th className="px-4 py-3">{isZh ? '活跃订阅' : 'Subscription'}</th>
                  <th className="px-4 py-3">{isZh ? '可用积分' : 'Credits'}</th>
                  <th className="px-4 py-3">{isZh ? '出图数' : 'Tasks'}</th>
                  <th className="px-5 py-3 text-right">{isZh ? '管理操作' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE8]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#FAF9F5]/60">
                    <td className="px-5 py-3.5">
                      <a className="font-bold text-[#141413] underline decoration-amber-400 underline-offset-4" href={'/admin?view=user&id='+encodeURIComponent(u.id)}>{u.name} ↗</a>
                      <div className="font-mono text-[11px] text-[#666259]">
                        {u.email}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {u.isAdmin ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-2.5 py-0.5 text-[10.5px] font-bold text-[#FACC15]">
                          <Shield className="h-3 w-3" />
                          Admin
                        </span>
                      ) : (
                        <span className="rounded-full border border-[#E7E4DC] bg-[#FAF9F5] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#5C584F]">
                          Member
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {u.activeSubscription ? (
                        <div>
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 border border-emerald-200">
                            {u.activeSubscription.planName || 'Active'}
                          </span>
                          <div className="mt-0.5 font-mono text-[10.5px] text-[#7A756A]">
                            ${((u.activeSubscription.amount || 0) / 100).toFixed(2)} /{' '}
                            {u.activeSubscription.interval || 'mo'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#8E897E]">Free</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1 font-mono text-sm font-bold text-[#141413]">
                        <Coins className="h-3.5 w-3.5 text-[#CA8A04]" />
                        {u.balance.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#5C584F]">
                      {u.taskCount}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setCreditTarget(u);
                            setCreditAction('grant_credits');
                            setCreditAmount('500');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#141413] px-3 py-1.5 text-[11px] font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                        >
                          <Coins className="h-3 w-3" />
                          {isZh ? '划拨积分' : '+/- Credits'}
                        </button>
                        <button
                          onClick={() => toggleAdmin(u)}
                          className="rounded-xl border border-[#DFDCD2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#4E4A42] hover:border-[#141413] hover:text-[#141413]"
                        >
                          {u.isAdmin
                            ? isZh
                              ? '取消管理员'
                              : 'Revoke Admin'
                            : isZh
                              ? '设为管理员'
                              : 'Make Admin'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
                    creditAction === 'grant_credits'
                      ? 'bg-[#141413] text-[#FACC15]'
                      : 'text-[#5C584F]'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isZh ? '发放积分' : 'Grant Credits'}
                </button>
                <button
                  type="button"
                  onClick={() => setCreditAction('deduct_credits')}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 font-bold ${
                    creditAction === 'deduct_credits'
                      ? 'bg-rose-600 text-white'
                      : 'text-[#5C584F]'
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
