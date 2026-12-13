'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  CreditCard,
  Coins,
  BookOpen,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';

type OverviewData = {
  kpis: {
    totalUsers: number;
    activeSubscriptions: number;
    mrrCents: number;
    totalActiveCredits: number;
    publishedPlaybooks: number;
    draftPlaybooks: number;
    totalBoards: number;
    totalTasks: number;
    completedTasks: number;
    failedTasks: number;
    totalOrders: number;
  };
  health: {
    llmModel: string;
    llmProvider: string;
    hasLlmKey: boolean;
    hasKieKey: boolean;
    hasStripeKey: boolean;
    hasR2: boolean;
  };
  activeSubscriptionsList: Array<{
    id: string;
    userEmail: string | null;
    planName: string | null;
    amount: number | null;
    currency: string | null;
    interval: string | null;
    creditsAmount: number | null;
    currentPeriodEnd: string | null;
  }>;
  recentTasks: Array<{
    id: string;
    model: string;
    status: string;
    costCredits: number;
    prompt: string;
    createdAt: string;
    userEmail: string | null;
  }>;
  recentRuns: Array<{
    id: string;
    triggerType: string;
    status: string;
    reposScanned: number;
    promptsFound: number;
    playbooksAdded: number;
    startedAt: string;
  }>;
};

export default function AdminOverviewPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-24 text-xs text-[#666259]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
        {isZh ? '正在加载运营总览数据...' : 'Loading live admin metrics...'}
      </div>
    );
  }

  const { kpis, health } = data;
  const mrrDollars = (kpis.mrrCents / 100).toFixed(2);

  const statCards = [
    {
      label: isZh ? '活跃订阅 & MRR' : 'Active Subs & MRR',
      value: `$${mrrDollars}`,
      sub: isZh
        ? `${kpis.activeSubscriptions} 位活跃付费订阅`
        : `${kpis.activeSubscriptions} active Stripe subs`,
      icon: CreditCard,
      href: '/admin/billing',
    },
    {
      label: isZh ? '注册用户数' : 'Total Users',
      value: kpis.totalUsers.toLocaleString(),
      sub: isZh ? '支持手动划拨积分与权限' : 'Manage roles & credits',
      icon: Users,
      href: '/admin/users',
    },
    {
      label: isZh ? '有效流通积分池' : 'Active Credits Pool',
      value: kpis.totalActiveCredits.toLocaleString(),
      sub: isZh ? 'FIFO 未过期可用余额' : 'Unexpired FIFO grants',
      icon: Coins,
      href: '/admin/users',
    },
    {
      label: isZh ? '已发布 pSEO 玩法页' : 'Published Playbooks',
      value: kpis.publishedPlaybooks.toLocaleString(),
      sub: isZh
        ? `${kpis.draftPlaybooks} 篇草稿 · 同步 Sitemap`
        : `${kpis.draftPlaybooks} drafts · synced to sitemap`,
      icon: BookOpen,
      href: '/admin/playbooks',
    },
    {
      label: isZh ? '用户项目画板' : 'Visual Boards',
      value: kpis.totalBoards.toLocaleString(),
      sub: isZh ? '已保存创意方案会话' : 'Saved Agent sessions',
      icon: Layers,
      href: '/admin/tasks',
    },
    {
      label: isZh ? 'Nano Banana 出图任务' : 'Render Tasks',
      value: kpis.totalTasks.toLocaleString(),
      sub: isZh
        ? `${kpis.completedTasks} 成功 · ${kpis.failedTasks} 失败`
        : `${kpis.completedTasks} done · ${kpis.failedTasks} failed`,
      icon: ImageIcon,
      href: '/admin/tasks',
    },
  ];

  const healthItems = [
    {
      name: isZh ? 'Agent 策划大脑 LLM' : 'Agent LLM Brain',
      ok: health.hasLlmKey,
      detail: `${health.llmProvider} · ${health.llmModel}`,
      href: '/admin/kb',
    },
    {
      name: isZh ? 'Kie Nano Banana 出图' : 'Kie Nano Banana',
      ok: health.hasKieKey,
      detail: health.hasKieKey ? 'API Key Configured' : 'Missing Key',
      href: '/admin/settings',
    },
    {
      name: isZh ? 'Stripe 收单与续费' : 'Stripe Billing',
      ok: health.hasStripeKey,
      detail: health.hasStripeKey ? 'Connected' : 'Missing Key',
      href: '/admin/settings',
    },
    {
      name: isZh ? 'Cloudflare R2 图床' : 'Cloudflare R2',
      ok: health.hasR2,
      detail: health.hasR2 ? 'Bucket Configured' : 'Missing Bucket',
      href: '/admin/settings',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#141413]">
            {isZh ? '运营总览仪表盘' : 'Operations Overview'}
          </h1>
          <p className="mt-0.5 text-xs text-[#666259]">
            {isZh
              ? '实时监控 AIImageVideo V3 核心营收、pSEO 知识库资产与生图引擎状态'
              : 'Live metrics across Stripe continuity, pSEO Playbooks, Visual Boards, and Nano Banana renders'}
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:border-[#141413]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {isZh ? '刷新数据' : 'Refresh'}
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="studio-card group flex flex-col justify-between rounded-2xl p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#666259]">
                  {c.label}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FAF9F5] text-[#141413] border border-[#EFECE4] group-hover:bg-[#141413] group-hover:text-[#FACC15]">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 font-display text-3xl font-bold tracking-tight text-[#141413]">
                {c.value}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-[#7A756A]">
                <span>{c.sub}</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* System Health Strip */}
      <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#141413]">
            {isZh ? '核心基础设施健康度' : 'Runtime Service Health'}
          </h2>
          <Link
            href="/admin/settings"
            className="text-xs font-semibold text-[#9A6700] hover:underline"
          >
            {isZh ? '前往密钥配置 →' : 'Configure keys →'}
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {healthItems.map((h) => (
            <Link
              key={h.name}
              href={h.href}
              className="flex items-start gap-2.5 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3.5 hover:border-[#141413]"
            >
              {h.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#141413]">{h.name}</div>
                <div className="mt-0.5 truncate font-mono text-[10.5px] text-[#666259]">
                  {h.detail}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Active Subscribers + Recent Harvest Runs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141413]">
              {isZh ? '活跃 Stripe 付费订阅' : 'Active Stripe Subscribers'}
            </h2>
            <Link
              href="/admin/billing"
              className="text-xs font-semibold text-[#5C584F] hover:text-[#141413]"
            >
              {isZh ? '查看全部 →' : 'View all →'}
            </Link>
          </div>
          {data.activeSubscriptionsList.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#7A756A]">
              {isZh ? '暂无活跃订阅' : 'No active subscriptions'}
            </p>
          ) : (
            <div className="space-y-2">
              {data.activeSubscriptionsList.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#141413]">
                      {s.userEmail || 'Unknown'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#666259]">
                      {s.planName || 'Subscription'} ·{' '}
                      {(s.creditsAmount || 0).toLocaleString()} credits /{' '}
                      {s.interval || 'month'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-[#141413]">
                      ${((s.amount || 0) / 100).toFixed(2)}{' '}
                      <span className="uppercase text-[10px] text-[#7A756A]">
                        {s.currency || 'usd'}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-emerald-700">
                      {s.currentPeriodEnd
                        ? `Renews ${new Date(s.currentPeriodEnd).toLocaleDateString()}`
                        : 'Active'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141413]">
              {isZh ? '最近知识库采集记录' : 'Recent Harvest Runs'}
            </h2>
            <Link
              href="/admin/kb"
              className="text-xs font-semibold text-[#5C584F] hover:text-[#141413]"
            >
              {isZh ? '运行采集 →' : 'Run harvester →'}
            </Link>
          </div>
          {data.recentRuns.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#7A756A]">
              {isZh ? '尚无采集记录' : 'No harvest runs yet'}
            </p>
          ) : (
            <div className="space-y-2">
              {data.recentRuns.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#141413]">
                      {r.reposScanned} repos · {r.promptsFound} parsed
                    </div>
                    <div className="text-[10.5px] text-[#7A756A]">
                      {new Date(r.startedAt).toLocaleString()} ({r.triggerType})
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 border border-emerald-200">
                    +{r.playbooksAdded}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
