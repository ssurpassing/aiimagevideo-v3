'use client';

import { studioText } from '@/lib/i18n/ui-extra';

import { useEffect, useState } from 'react';
import { Loader2, CreditCard, Receipt, Coins } from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';

type BillingResponse = {
  issues: Array<{ kind: 'uncredited' | 'refunds' | 'stalled'; ref: string; at: string }>;
  storageErrors: number;
  summary: {
    activeCount: number;
    mrrCents: number;
    orderCount: number;
    ledgerCount: number;
  };
  subscriptions: Array<{
    id: string;
    subscriptionNo: string;
    subscriptionId: string;
    userEmail: string | null;
    status: string;
    paymentProvider: string;
    planName: string | null;
    amount: number | null;
    currency: string | null;
    interval: string | null;
    creditsAmount: number | null;
    currentPeriodEnd: string | null;
    createdAt: string;
  }>;
  orders: Array<{
    id: string;
    orderNo: string;
    userEmail: string | null;
    status: string;
    amount: number;
    currency: string;
    planName: string | null;
    paymentProvider: string;
    paidAt: string | null;
    createdAt: string;
  }>;
  transactions: Array<{
    id: string;
    userEmail: string | null;
    transactionNo: string;
    transactionType: string;
    transactionScene: string | null;
    credits: string;
    remainingCredits: string;
    description: string | null;
    expiresAt: string | null;
    status: string;
    createdAt: string;
  }>;
};

export default function AdminBillingPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [data, setData] = useState<BillingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'subs' | 'orders' | 'ledger'>('subs');

  useEffect(() => {
    fetch('/api/admin/billing')
      .then((r) => r.ok ? r.json() : null)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (!loading && !data) {
    return <p role="alert">{studioText(locale, 'billingError')}</p>;
  }
  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-20 text-xs text-[#666259]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
        {isZh ? '加载订阅与账单流水...' : 'Loading billing & revenue data...'}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#141413]">
          {isZh ? 'Stripe 订阅与账单流水' : 'Subscriptions & Revenue Ledger'}
        </h1>
        <p className="mt-0.5 text-xs text-[#666259]">
          {isZh
            ? '监控平滑迁移的老订阅续费状态、新订单记录与全量 FIFO 积分变动明细'
            : 'Track Stripe recurring subscriptions, checkout orders, and the FIFO credit ledger'}
        </p>
      </div>

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs">
        <div className="flex flex-wrap gap-5">
          {(['uncredited','refunds','stalled'] as const).map(kind => (
            <details key={kind}>
              <summary className="cursor-pointer">{studioText(locale, kind)} · {data.issues.filter(i => i.kind === kind).length}</summary>
              {data.issues.filter(i => i.kind === kind).map(i => (
                <div key={i.ref} className="mt-2 break-all font-mono">{i.ref} · {new Date(i.at).toLocaleString(locale)}</div>
              ))}
            </details>
          ))}
          <a href="/admin/telemetry">{studioText(locale, 'storageErrors')} · {data.storageErrors}</a>
        </div>
      </section>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
          <div className="text-[11px] font-semibold text-[#666259]">
            {isZh ? '活跃订阅数' : 'Active Subscriptions'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#141413]">
            {data.summary.activeCount}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
          <div className="text-[11px] font-semibold text-[#666259]">
            {isZh ? '月度经常性收入 (MRR)' : 'Monthly Recurring (MRR)'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-700">
            ${(data.summary.mrrCents / 100).toFixed(2)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
          <div className="text-[11px] font-semibold text-[#666259]">
            {isZh ? '订单总数' : 'Total Orders'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#141413]">
            {data.summary.orderCount}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
          <div className="text-[11px] font-semibold text-[#666259]">
            {isZh ? '积分账本记录' : 'Credit Ledger Entries'}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#141413]">
            {data.summary.ledgerCount}
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="inline-flex gap-1 rounded-xl border border-[#E7E4DC] bg-white p-1">
        {[
          { id: 'subs' as const, icon: CreditCard, label: isZh ? '活跃订阅' : 'Subscriptions' },
          { id: 'orders' as const, icon: Receipt, label: isZh ? '支付订单' : 'Orders' },
          { id: 'ledger' as const, icon: Coins, label: isZh ? '积分流水账本' : 'Credit Ledger' },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#141413] text-[#FACC15]'
                  : 'text-[#5C584F] hover:text-[#141413]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="overflow-hidden rounded-3xl border border-[#E7E4DC] bg-white">
        {tab === 'subs' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase text-[#7A756A]">
                <tr>
                  <th className="px-5 py-3">{isZh ? '订阅用户' : 'Subscriber'}</th>
                  <th className="px-4 py-3">{isZh ? '方案' : 'Plan'}</th>
                  <th className="px-4 py-3">{isZh ? '金额' : 'Amount'}</th>
                  <th className="px-4 py-3">{isZh ? '周期积分' : 'Credits'}</th>
                  <th className="px-4 py-3">{isZh ? '状态' : 'Status'}</th>
                  <th className="px-5 py-3">{isZh ? '下期续费 / Stripe ID' : 'Renewal / Stripe ID'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE8]">
                {data.subscriptions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3.5 font-mono text-[11.5px] font-semibold text-[#141413]">
                      {s.userEmail || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-semibold">{s.planName || 'Plan'}</td>
                    <td className="px-4 py-3.5 font-mono font-bold">
                      ${((s.amount || 0) / 100).toFixed(2)} / {s.interval || 'mo'}
                    </td>
                    <td className="px-4 py-3.5 font-mono">
                      {(s.creditsAmount || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase ${
                          s.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#F5F3ED] text-[#666259]'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-[11px] text-[#3D3A33]">
                        {s.currentPeriodEnd
                          ? new Date(s.currentPeriodEnd).toLocaleDateString()
                          : '—'}
                      </div>
                      <div className="font-mono text-[10px] text-[#8E897E]">
                        {s.subscriptionId}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'orders' && (
          <div className="overflow-x-auto">
            {data.orders.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#7A756A]">
                {isZh ? 'V3 新库暂无新增支付订单记录' : 'No new checkout orders recorded yet'}
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase text-[#7A756A]">
                  <tr>
                    <th className="px-5 py-3">Order No</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE8]">
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-5 py-3 font-mono text-[11px]">{o.orderNo}</td>
                      <td className="px-4 py-3 font-mono text-[11px]">{o.userEmail || '—'}</td>
                      <td className="px-4 py-3 font-semibold">{o.planName || '—'}</td>
                      <td className="px-4 py-3 font-mono font-bold">
                        ${(o.amount / 100).toFixed(2)} {o.currency.toUpperCase()}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#FAF9F5] px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase border border-[#E7E4DC]">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-[11px] text-[#666259]">
                        {new Date(o.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'ledger' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase text-[#7A756A]">
                <tr>
                  <th className="px-5 py-3">{isZh ? '用户' : 'User'}</th>
                  <th className="px-4 py-3">{isZh ? '类型 / 场景' : 'Type / Scene'}</th>
                  <th className="px-4 py-3">{isZh ? '变动积分' : 'Amount'}</th>
                  <th className="px-4 py-3">{isZh ? '当前剩余' : 'Remaining'}</th>
                  <th className="px-4 py-3">{isZh ? '说明' : 'Description'}</th>
                  <th className="px-5 py-3">{isZh ? '时间' : 'Time'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE8]">
                {data.transactions.map((tx) => {
                  const num = Number(tx.credits || 0);
                  return (
                    <tr key={tx.id}>
                      <td className="px-5 py-3 font-mono text-[11px]">{tx.userEmail || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            tx.transactionType === 'grant'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {tx.transactionType}
                        </span>
                        {tx.transactionScene && (
                          <span className="ml-1.5 font-mono text-[10px] text-[#7A756A]">
                            {tx.transactionScene}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 font-mono font-bold ${
                          num >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {num >= 0 ? `+${num.toLocaleString()}` : num.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#5C584F]">
                        {Number(tx.remainingCredits || 0).toLocaleString()}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-[11px] text-[#4E4A42]">
                        {tx.description || '—'}
                      </td>
                      <td className="px-5 py-3 text-[11px] text-[#7A756A]">
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
