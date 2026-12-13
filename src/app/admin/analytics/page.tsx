'use client';
import {opsText} from '@/lib/i18n/ui-extra';

import { useEffect, useState } from 'react';
import {
  Sparkles,
  TrendingUp,
  Users,
  MessageSquare,
  Loader2,
  ChevronDown,
  ChevronUp,
  Send,
  Clock,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { SimpleMarkdown } from '@/components/SimpleMarkdown';

type AnalyticsPayload = {
  growth: {
    totalUsers: number;
    paidSubscribers: number;
    paidConversionPct: number;
    mrrUsd: number;
    totalBoards: number;
    totalMessages: number;
    totalRenders: number;
    playbookMix: Array<{
      vertical: string;
      mediaType: string;
      count: number;
      views: number;
    }>;
  };
  personas: Array<{
    id: string;
    name: string;
    email: string;
    segment: string;
    planName: string;
    monthlyUsd: number;
    balance: number;
    spentCredits: number;
    boardCount: number;
    renderCount: number;
    verticals: string[];
    joinedAt: string;
  }>;
  sessions: Array<{
    id: string;
    title: string;
    vertical: string;
    userEmail: string;
    playbookSlug: string | null;
    assetCount: number;
    messageCount: number;
    toolsUsed: string[];
    updatedAt: string;
    transcript: Array<{
      role: string;
      text: string;
      tools: string[];
      createdAt: string;
    }>;
  }>;
  savedReports: Array<{
    id: string;
    reportType: string;
    title: string;
    question: string;
    summaryMd: string;
    model: string;
    totalTokens: number;
    createdAt: string;
  }>;
};

export default function AdminAnalyticsPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [customQ, setCustomQ] = useState('');
  const [runningAi, setRunningAi] = useState(false);
  const [activeReport, setActiveReport] = useState<AnalyticsPayload['savedReports'][number] | null>(
    null
  );
  const [aiErr, setAiErr] = useState('');

  const [inspect,setInspect]=useState(false);
  const load = async (show=false) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/analytics'+(show?'?inspect=1':''));
      if (res.ok) {
        const json: AnalyticsPayload = await res.json();
        setInspect(show);setData(json);
        if (json.savedReports?.[0]) setActiveReport(json.savedReports[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runAiAudit = async (
    reportType: 'growth' | 'personas' | 'conversations' | 'tokens' | 'custom',
    question?: string
  ) => {
    setRunningAi(true);
    setAiErr('');
    try {
      const res = await fetch('/api/admin/ai-analyst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportType, question, locale }),
      });
      const json = await res.json();
      if (!res.ok || !json.report) throw new Error(json.error || 'AI analysis failed');
      setActiveReport(json.report);
      if (reportType === 'custom') setCustomQ('');
      await load();
    } catch (e) {
      setAiErr(e instanceof Error ? e.message : 'AI Analyst error');
    } finally {
      setRunningAi(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-20 text-xs text-[#666259]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
        {isZh ? '加载增长、用户画像与会话分析...' : 'Loading growth, personas & conversations...'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#141413]">
          {isZh ? '增长管理、用户画像与 AI 经营分析官' : 'Growth, Personas, Sessions & AI Ops Analyst'}
        </h1>
        <p className="mt-0.5 text-xs text-[#666259]">
          {isZh
            ? '由 DeepSeek 实时读取生产库指标与真实用户会话记录，输出增长策略、画像分层与产品迭代建议'
            : 'Interrogate live Supabase funnel metrics, user personas, and real session transcripts with DeepSeek AI'}
        </p>
      </div>

      {/* AI EXECUTIVE ANALYST COMMAND STUDIO */}
      <section className="rounded-3xl border border-[#262522] bg-[#141413] p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-0.5 font-mono text-[10.5px] font-bold text-[#FACC15]">
              <Sparkles className="h-3 w-3" />
              AI EXECUTIVE OPS ANALYST · LIVE DB GROUNDED
            </div>
            <h2 className="mt-2 font-display text-lg font-bold">
              {isZh ? '一键调用 AI 深度分析平台经营数据与用户对话' : 'Generate AI Intelligence Reports from Live Data'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'growth' as const, zh: '增长与 SEO 机会', en: 'Growth & SEO Brief' },
              { id: 'personas' as const, zh: '用户画像分层', en: 'User Personas' },
              { id: 'conversations' as const, zh: '会话痛点洞察', en: 'Conversation Audit' },
              { id: 'tokens' as const, zh: 'Token 成本审计', en: 'Token Cost Audit' },
            ].map((btn) => (
              <button
                key={btn.id}
                disabled={runningAi}
                onClick={() => runAiAudit(btn.id)}
                className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FACC15] hover:text-[#FACC15] disabled:opacity-40"
              >
                {isZh ? btn.zh : btn.en}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (customQ.trim()) runAiAudit('custom', customQ.trim());
          }}
          className="mt-4 flex gap-2"
        >
          <input
            value={customQ}
            onChange={(e) => setCustomQ(e.target.value)}
            placeholder={
              isZh
                ? '向 AI 运营官任意提问，例如：分析目前哪些垂类玩法最缺视频模板，如何提高老用户复购？'
                : 'Ask the AI Ops Analyst anything about your metrics, users, or sessions...'
            }
            className="flex-1 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs text-white placeholder:text-white/45 focus:border-[#FACC15] focus:outline-none"
          />
          <button
            type="submit"
            disabled={runningAi || !customQ.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 py-2.5 text-xs font-bold text-[#141413] hover:bg-[#FDE047] disabled:opacity-40"
          >
            {runningAi ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            {isZh ? 'AI 分析' : 'Analyze'}
          </button>
        </form>

        {aiErr && (
          <div className="mt-3 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {aiErr}
          </div>
        )}

        {activeReport && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#FACC15]">{activeReport.title}</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-white/60">
                <Clock className="h-3 w-3" />
                {activeReport.model} · {activeReport.totalTokens} tok ·{' '}
                {new Date(activeReport.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="max-h-72 overflow-y-auto pr-1 text-white/90">
              <SimpleMarkdown content={activeReport.summaryMd} dark />
            </div>
          </div>
        )}
      </section>

      {/* GROWTH FUNNEL & MULTI-MODAL PLAYBOOK MIX */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#141413]">
            <TrendingUp className="h-4 w-4 text-[#CA8A04]" />
            {isZh ? '核心增长漏斗' : 'Core Growth Funnel'}
          </div>
          <div className="space-y-3 text-xs">
            {[
              { label: isZh ? '注册用户数' : 'Registered Users', val: data.growth.totalUsers, pct: 100 },
              {
                label: isZh ? '付费订阅转化' : 'Paid Stripe Subscribers',
                val: `${data.growth.paidSubscribers} (${data.growth.paidConversionPct}%)`,
                pct: Math.min(100, Math.max(8, data.growth.paidConversionPct)),
              },
              {
                label: isZh ? '视觉项目画板数' : 'Visual Project Boards',
                val: data.growth.totalBoards,
                pct: Math.min(100, Math.max(12, data.growth.totalBoards * 10)),
              },
              {
                label: isZh ? '用户多轮对话消息' : 'Agent Conversation Turns',
                val: data.growth.totalMessages,
                pct: Math.min(100, Math.max(12, data.growth.totalMessages * 4)),
              },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex justify-between font-semibold">
                  <span className="text-[#4E4A42]">{row.label}</span>
                  <span className="font-mono text-[#141413]">{row.val}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#F2EFE8]">
                  <div
                    className="h-full rounded-full bg-[#141413]"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5 lg:col-span-7">
          <div className="mb-3 text-sm font-bold text-[#141413]">
            {isZh ? 'pSEO 知识库多模态垂类分布（生图 vs 视频）' : 'pSEO Playbook Coverage (Image vs Video)'}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {data.growth.playbookMix.map((m) => (
              <div
                key={`${m.vertical}-${m.mediaType}`}
                className="rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#9A6700]">
                    {m.mediaType}
                  </span>
                  <span className="font-display text-lg font-bold text-[#141413]">
                    {m.count}
                  </span>
                </div>
                <div className="mt-1 truncate font-semibold text-[#4E4A42]">
                  {m.vertical}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* USER PERSONAS TABLE */}
      <section className="overflow-hidden rounded-3xl border border-[#E7E4DC] bg-white">
        <div className="flex items-center gap-2 border-b border-[#EFECE4] px-5 py-4 text-sm font-bold text-[#141413]">
          <Users className="h-4 w-4 text-[#CA8A04]" />
          {isZh ? '用户画像与价值分层' : 'User Persona Segmentation'}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase text-[#7A756A]">
              <tr>
                <th className="px-5 py-3">{isZh ? '用户' : 'User'}</th>
                <th className="px-4 py-3">{isZh ? '智能画像分层' : 'Persona Segment'}</th>
                <th className="px-4 py-3">{isZh ? '方案 / MRR' : 'Plan / MRR'}</th>
                <th className="px-4 py-3">{isZh ? '剩余 / 已消耗积分' : 'Balance / Spent'}</th>
                <th className="px-5 py-3">{isZh ? '活跃度（画板 / 出图）' : 'Engagement'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFE8]">
              {data.personas.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3">
                    <div className="font-bold text-[#141413]">{p.name}</div>
                    <div className="font-mono text-[11px] text-[#666259]">{p.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                        p.segment.includes('Pro')
                          ? 'bg-[#141413] text-[#FACC15]'
                          : p.segment.includes('Paid')
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#FAF9F5] text-[#5C584F] border border-[#E7E4DC]'
                      }`}
                    >
                      {p.segment}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {p.planName} {p.monthlyUsd > 0 ? `($${p.monthlyUsd})` : ''}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    <strong>{p.balance.toLocaleString()}</strong> / {p.spentCredits.toLocaleString()}
                  </td>
                  <td className="px-5 py-3 font-mono text-[#5C584F]">
                    {p.boardCount} boards · {p.renderCount} renders
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* CONVERSATION & SESSION TRANSCRIPT INSPECTOR */}
      <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#141413]">
          <MessageSquare className="h-4 w-4 text-[#CA8A04]" />
          {isZh ? '用户会话记录与 Agent 工具调用透视' : 'User Conversation & Agent Session Inspector'}
        </div>
        <button className="mb-4 text-xs font-semibold underline" onClick={()=>void load(!inspect)}>{opsText(locale,inspect?'hide':'inspect')}</button>
        {data.sessions.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#7A756A]">
            {isZh
              ? '尚无会话记录，去 /studio 和 Agent 对话一次后即可在此完整回溯。'
              : 'No recorded sessions yet — run a brief in /studio to inspect full transcripts here.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {data.sessions.map((s) => {
              const open = expandedSessionId === s.id;
              return (
                <div
                  key={s.id}
                  className="rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSessionId(open ? null : s.id)}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#141413]">{s.title}</span>
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] border border-[#E7E4DC]">
                          {s.vertical}
                        </span>
                        {s.toolsUsed.map((t) => (
                          <span
                            key={t}
                            className="rounded bg-[#FEF9E7] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#9A6700]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                      <div className="mt-1 font-mono text-[10.5px] text-[#7A756A]">
                        {s.userEmail} · {s.messageCount} msgs · {s.assetCount} assets ·{' '}
                        {new Date(s.updatedAt).toLocaleString()}
                      </div>
                    </div>
                    {open ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-[#666259]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#666259]" />
                    )}
                  </button>

                  {open && <a className="inline-block mx-4 mb-3 underline text-teal-800" href={'/admin/creations?session='+encodeURIComponent(s.id)}>{opsText(locale,'viewChat')} ↗</a>}
                  {open && s.transcript.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[#E7E4DC] pt-3">
                      {s.transcript.map((m, idx) => (
                        <div
                          key={idx}
                          className={`rounded-xl p-2.5 text-[11.5px] leading-relaxed ${
                            m.role === 'user'
                              ? 'bg-[#141413] text-white'
                              : 'border border-[#E7E4DC] bg-white text-[#3D3A33]'
                          }`}
                        >
                          <div className="mb-0.5 font-mono text-[9.5px] uppercase opacity-70">
                            {m.role} {m.tools.length > 0 ? `· tools: ${m.tools.join(', ')}` : ''}
                          </div>
                          <div className="whitespace-pre-wrap">{m.text || '[Tool-only step]'}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
