'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Loader2,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { SimpleMarkdown } from '@/components/SimpleMarkdown';

type TelemetryData = {
  tokens: {
    totalCalls: number;
    promptTokens: number;
    completionTokens: number;
    reasoningTokens: number;
    totalTokens: number;
    totalCostUsd: number;
    avgLatencyMs: number;
    failedOrFallbackCalls: number;
    byModel: Array<{
      model: string;
      provider: string;
      calls: number;
      totalTokens: number;
      costUsd: number;
      avgLatencyMs: number;
    }>;
    recent: Array<{
      id: string;
      route: string;
      model: string;
      promptTokens: number;
      completionTokens: number;
      reasoningTokens: number;
      totalTokens: number;
      estimatedCostUsd: string;
      latencyMs: number;
      toolCallsCount: number;
      status: string;
      errorMessage: string | null;
      createdAt: string;
    }>;
  };
  events: {
    counts: { total: number; errors: number; warnings: number; infos: number };
    items: Array<{
      id: string;
      level: string;
      source: string;
      route: string;
      statusCode: number | null;
      latencyMs: number | null;
      message: string;
      createdAt: string;
    }>;
  };
};

type ProbeItem = {
  service: string;
  ok: boolean;
  latencyMs: number;
  detail: string;
};

export default function AdminTelemetryPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [data, setData] = useState<TelemetryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState('all');
  const [probing, setProbing] = useState(false);
  const [probes, setProbes] = useState<ProbeItem[] | null>(null);
  const [aiDiagnosing, setAiDiagnosing] = useState(false);
  const [aiReport, setAiReport] = useState<{ title: string; summaryMd: string; model: string } | null>(
    null
  );

  const load = useCallback(async (lvl = levelFilter) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/telemetry?level=${encodeURIComponent(lvl)}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [levelFilter]);

  useEffect(() => {
    load(levelFilter);
  }, [levelFilter, load]);

  const runHealthProbe = async () => {
    setProbing(true);
    try {
      const res = await fetch('/api/admin/telemetry', { method: 'POST' });
      const json = await res.json();
      if (res.ok) {
        setProbes(json.probes || []);
        await load(levelFilter);
      }
    } finally {
      setProbing(false);
    }
  };

  const runAiDiagnosis = async (reportType: 'health' | 'tokens') => {
    setAiDiagnosing(true);
    try {
      const res = await fetch('/api/admin/ai-analyst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportType, locale }),
      });
      const json = await res.json();
      if (res.ok && json.report) {
        setAiReport(json.report);
        await load(levelFilter);
      }
    } finally {
      setAiDiagnosing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#141413]">
            {isZh ? '系统健康、异常报错与 Token 监控' : 'System Health, Errors & LLM Tokens'}
          </h1>
          <p className="mt-0.5 text-xs text-[#666259]">
            {isZh
              ? '实时追踪数据库连接、LLM / Serper / Kie 可用性、异常堆栈以及每次 Agent 对话的 Token 消耗与延迟'
              : 'Live infrastructure probes, error & anomaly stream, and per-call LLM token & latency telemetry'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={runHealthProbe}
            disabled={probing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2 text-xs font-bold text-white hover:bg-[#2A2A26] disabled:opacity-50"
          >
            {probing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FACC15]" />
            ) : (
              <Zap className="h-3.5 w-3.5 text-[#FACC15]" />
            )}
            {isZh ? '运行全栈实时健康探针' : 'Run Live Health Probe'}
          </button>
          <button
            onClick={() => runAiDiagnosis('health')}
            disabled={aiDiagnosing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CA8A04] bg-[#FEFCE8] px-3.5 py-2 text-xs font-bold text-[#9A6700] hover:bg-[#FEF08A] disabled:opacity-50"
          >
            {aiDiagnosing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isZh ? 'AI 诊断异常与成本' : 'AI Root-Cause Audit'}
          </button>
          <button
            onClick={() => load(levelFilter)}
            className="rounded-xl border border-[#DFDCD2] bg-white p-2 text-[#141413] hover:border-[#141413]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Live Probe Results */}
      {probes && (
        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#141413]">
            {isZh ? '最新实时基础设施探针结果' : 'Live Infrastructure Probe Results'}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {probes.map((p) => (
              <div
                key={p.service}
                className={`rounded-2xl border p-3.5 text-xs ${
                  p.ok
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-rose-200 bg-rose-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold text-[#141413]">
                  <span className="truncate">{p.service}</span>
                  {p.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                </div>
                <div className="mt-1 font-mono text-[10.5px] text-[#5C584F]">
                  {p.latencyMs > 0 ? `${p.latencyMs}ms · ` : ''}
                  {p.detail}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AI Diagnosis Output */}
      {aiReport && (
        <section className="rounded-3xl border border-[#F3E1A0] bg-[#FEFCE8] p-6">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#9A6700]">
              <Sparkles className="h-4 w-4" />
              {aiReport.title}
            </div>
            <span className="font-mono text-[10.5px] text-[#9A6700]">{aiReport.model}</span>
          </div>
          <div className="text-[#3D3110]">
            <SimpleMarkdown content={aiReport.summaryMd} />
          </div>
        </section>
      )}

      {loading || !data ? (
        <div className="flex items-center justify-center py-16 text-xs text-[#666259]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
          Loading telemetry...
        </div>
      ) : (
        <>
          {/* Token & Reliability KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#666259]">
                <span>{isZh ? '累计 LLM Token 消耗' : 'Total LLM Tokens'}</span>
                <Cpu className="h-3.5 w-3.5 text-[#CA8A04]" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#141413]">
                {data.tokens.totalTokens.toLocaleString()}
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-[#7A756A]">
                In {data.tokens.promptTokens.toLocaleString()} · Out{' '}
                {data.tokens.completionTokens.toLocaleString()}
                {data.tokens.reasoningTokens > 0
                  ? ` · Think ${data.tokens.reasoningTokens.toLocaleString()}`
                  : ''}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
              <div className="text-[11px] font-semibold text-[#666259]">
                {isZh ? '预估大模型成本 (USD)' : 'Est. LLM Cost (USD)'}
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#141413]">
                ${data.tokens.totalCostUsd.toFixed(4)}
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-[#7A756A]">
                {data.tokens.totalCalls} calls · {data.tokens.failedOrFallbackCalls} fallback/err
              </div>
            </div>

            <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#666259]">
                <span>{isZh ? 'Agent 平均响应延迟' : 'Avg Agent Latency'}</span>
                <Activity className="h-3.5 w-3.5 text-emerald-600" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#141413]">
                {(data.tokens.avgLatencyMs / 1000).toFixed(2)}s
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-[#7A756A]">
                {data.tokens.avgLatencyMs}ms avg end-to-end
              </div>
            </div>

            <div className="rounded-2xl border border-[#E7E4DC] bg-white p-4">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#666259]">
                <span>{isZh ? '报错 / 警告事件数' : 'Errors & Warnings'}</span>
                <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#141413]">
                {data.events.counts.errors}{' '}
                <span className="text-base font-semibold text-amber-600">
                  / {data.events.counts.warnings} warn
                </span>
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-[#7A756A]">
                {data.events.counts.total} total telemetry events
              </div>
            </div>
          </div>

          {/* Token Breakdown by Model + Recent Calls */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#141413]">
                  {isZh ? '按模型统计 Token 消耗' : 'Token Usage by Model'}
                </h2>
                <button
                  onClick={() => runAiDiagnosis('tokens')}
                  disabled={aiDiagnosing}
                  className="text-[11px] font-bold text-[#9A6700] hover:underline"
                >
                  {isZh ? 'AI 优化成本 →' : 'AI Cost Audit →'}
                </button>
              </div>
              {data.tokens.byModel.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#7A756A]">
                  {isZh ? '暂无 LLM 调用记录，去 /studio 发一次任务即可自动采集。' : 'No LLM calls logged yet.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.tokens.byModel.map((m) => (
                    <div
                      key={`${m.provider}-${m.model}`}
                      className="rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-[#141413]">
                        <span className="font-mono">{m.model}</span>
                        <span className="font-mono text-[#9A6700]">
                          ${m.costUsd.toFixed(4)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-[#666259]">
                        <span>
                          {m.calls} calls · {m.totalTokens.toLocaleString()} tok
                        </span>
                        <span>{(m.avgLatencyMs / 1000).toFixed(1)}s avg</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Live System Error / Anomaly Event Stream */}
            <section className="rounded-3xl border border-[#E7E4DC] bg-white p-5 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#141413]">
                  {isZh ? '系统事件、异常与报错流' : 'System Error & Anomaly Stream'}
                </h2>
                <div className="flex gap-1">
                  {['all', 'error', 'warn', 'info'].map((lv) => (
                    <button
                      key={lv}
                      onClick={() => setLevelFilter(lv)}
                      className={`rounded-lg px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase ${
                        levelFilter === lv
                          ? 'bg-[#141413] text-[#FACC15]'
                          : 'border border-[#E7E4DC] bg-[#FAF9F5] text-[#5C584F]'
                      }`}
                    >
                      {lv}
                    </button>
                  ))}
                </div>
              </div>

              {data.events.items.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#7A756A]">
                  {isZh ? '当前无异常事件记录（系统运行平稳）。' : 'No system events in this filter.'}
                </p>
              ) : (
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {data.events.items.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              ev.level === 'error' || ev.level === 'critical'
                                ? 'bg-rose-100 text-rose-800'
                                : ev.level === 'warn'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ev.level}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-[#141413]">
                            {ev.source}
                          </span>
                          {ev.route && (
                            <span className="font-mono text-[10.5px] text-[#7A756A]">
                              {ev.route}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-[#8E897E]">
                          {ev.latencyMs ? `${ev.latencyMs}ms · ` : ''}
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-[#3D3A33]">
                        {ev.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
