'use client';

import { useEffect, useState } from 'react';
import {
  Play,
  Plus,
  Star,
  Power,
  Loader2,
  Terminal,
  GitBranch,
  CheckCircle2,
  Clock,
  Zap,
} from 'lucide-react';
import { opsText } from '@/lib/i18n/ui-extra';
import { useLocale } from '@/components/LocaleProvider';

type Source = {
  id: string;
  repo: string;
  mediaType: string;
  branch: string;
  filePath: string;
  displayName: string;
  stars: number;
  enabled: boolean;
  collectedCount: number;
  lastSyncedAt: string | null;
};

type HarvestRun = {
  id: string;
  triggerType: string;
  status: string;
  reposScanned: number;
  promptsFound: number;
  playbooksAdded: number;
  logsJson: Array<{ time: string; message: string }>;
  startedAt: string;
};

export default function KbAdminPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [sources, setSources] = useState<Source[]>([]);
  const [runs, setRuns] = useState<HarvestRun[]>([]);
  const [totalPlaybooks, setTotalPlaybooks] = useState(0);
  const [loading, setLoading] = useState(true);
  const [harvesting, setHarvesting] = useState(false);
  const [mediaType,setMediaType]=useState('image');
  const [newRepo, setNewRepo] = useState('');
  const [coverUsage,setCoverUsage]=useState<{used:number;limit:number}>();
  const [newFile, setNewFile] = useState('README.md');
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [llmForm, setLlmForm] = useState({
    providerType: 'openai-compatible',
    baseUrl: 'https://www.sophnet.com/api/open-apis/v1',
    model: 'DeepSeek-V4.1-Flash-1017',
    apiKey: '',
  });
  const [savingLlm, setSavingLlm] = useState(false);
  const [testingLlm, setTestingLlm] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [res, llmRes] = await Promise.all([
        fetch('/api/admin/sources'),
        fetch('/api/admin/llm-config'),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unauthorized');
      setSources(data.sources || []);
      setCoverUsage(data.coverUsage);
      setRuns(data.runs || []);
      setTotalPlaybooks(data.totalPlaybooks || 0);
      if (llmRes.ok) {
        const l = await llmRes.json();
        setLlmForm({
          providerType: l.providerType || 'openai-compatible',
          baseUrl: l.baseUrl || 'https://www.sophnet.com/api/open-apis/v1',
          model: l.model || 'DeepSeek-V4.1-Flash-1017',
          apiKey: l.apiKeyPreview || '',
        });
      }
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : 'Failed to load', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveLlmConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLlm(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/llm-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(llmForm),
      });
      if (!res.ok) throw new Error('保存 LLM 配置失败');
      setMsg({
        text: isZh
          ? 'Agent LLM 通道配置已实时保存至 Supabase！'
          : 'Agent LLM configuration saved to Supabase!',
        type: 'success',
      });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : 'Save failed', type: 'error' });
    } finally {
      setSavingLlm(false);
    }
  };

  const testLlmConnection = async () => {
    setTestingLlm(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/llm-config', { method: 'PUT' });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Connection test failed');
      setMsg({
        text: isZh
          ? `LLM 连通测试成功：${data.modelId} (${data.providerType}) · 耗时 ${data.latencyMs}ms · 回复 "${data.reply}"`
          : `LLM Live Test Passed: ${data.modelId} (${data.providerType}) in ${data.latencyMs}ms — "${data.reply}"`,
        type: 'success',
      });
    } catch (err) {
      setMsg({
        text: err instanceof Error ? err.message : 'LLM test failed',
        type: 'error',
      });
    } finally {
      setTestingLlm(false);
    }
  };

  const triggerHarvest = async () => {
    setHarvesting(true);
    setMsg(null);
    try {
      const res = await fetch('/api/cron/harvest-playbooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxAdd: 24 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Harvest failed');
      setMsg({
        text: isZh
          ? `采集完成：扫描 ${data.reposScanned} 个仓库，解析 ${data.promptsFound} 条，新增入库 ${data.playbooksAdded} 条 pSEO 玩法页！`
          : `Harvest complete: scanned ${data.reposScanned} repos, parsed ${data.promptsFound} prompts, added ${data.playbooksAdded} new playbooks!`,
        type: 'success',
      });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : 'Harvest failed', type: 'error' });
    } finally {
      setHarvesting(false);
    }
  };

  const addSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepo.trim()) return;
    await fetch('/api/admin/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repo: newRepo, filePath: newFile, mediaType }),
    });
    setNewRepo('');
    await load();
  };

  const toggleSource = async (src: Source) => {
    await fetch('/api/admin/sources', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: src.id, enabled: !src.enabled }),
    });
    setSources((prev) => prev.map((s) => (s.id === src.id ? { ...s, enabled: !s.enabled } : s)));
  };

  const latestLogs = runs[0]?.logsJson || [];

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[#E7E4DC] bg-white p-6 sm:flex-row sm:flex-wrap sm:items-center">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#F3E1A0] bg-[#FEFCE8] px-3 py-0.5 text-[11px] font-bold text-[#9A6700]">
            <Clock className="h-3 w-3" />
            {isZh
              ? 'Vercel Cron 每日 00:00 UTC 自动跑批 · 一库驱动 Agent RAG 与 Google pSEO'
              : 'Vercel Cron Daily 00:00 UTC · Powers Both Agent RAG & Google pSEO'}
          </div>
          <h1 className="font-display text-2xl font-bold text-[#141413]">
            {isZh ? '知识库自动采集引擎 & Agent 大脑' : 'GitHub Harvester & Agent LLM Brain'}
          </h1>
          <p className="mt-1 text-xs text-[#666259]">
            {isZh ? (
              <>
                当前 Supabase 知识库已发布 <strong className="text-[#141413]">{totalPlaybooks}</strong> 条可收录玩法报告页（同步进 <code className="font-mono">/sitemap.xml</code>）
              </>
            ) : (
              <>
                Currently <strong className="text-[#141413]">{totalPlaybooks}</strong> published playbooks live in Supabase (auto-synced to <code className="font-mono">/sitemap.xml</code>)
              </>
            )}
          </p>
        </div>

        <button
          onClick={triggerHarvest}
          disabled={harvesting}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-xs font-bold text-white hover:bg-[#2A2A26] disabled:opacity-50"
        >
          {harvesting ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#FACC15]" />
          ) : (
            <Play className="h-4 w-4 fill-current text-[#FACC15]" />
          )}
          {harvesting
            ? isZh
              ? '正在抓取 GitHub...'
              : 'Harvesting GitHub...'
            : isZh
              ? '立即执行一次 GitHub 采集'
              : 'Run GitHub Harvest Now'}
        </button>
      </section>

      {msg && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            msg.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Agent LLM Brain Config Panel */}
      <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">
              {isZh ? 'Agent 策划大脑 LLM 通道配置' : 'Agent Creative Director LLM Config'}
            </h2>
            <p className="mt-0.5 text-xs text-[#666259]">
              {isZh
                ? '支持 OpenAI 兼容接口（Sophnet / DeepSeek / 自定义代理）、OpenRouter 与 Anthropic 兼容接口，保存后可一键实测连通性'
                : 'Supports OpenAI-compatible endpoints (Sophnet / DeepSeek), OpenRouter, and Anthropic-compatible APIs'}
            </p>
          </div>
          <button
            type="button"
            onClick={testLlmConnection}
            disabled={testingLlm}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CA8A04] bg-[#FEFCE8] px-3.5 py-2 text-xs font-bold text-[#9A6700] hover:bg-[#FEF08A] disabled:opacity-50"
          >
            {testingLlm ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5" />
            )}
            {testingLlm
              ? isZh
                ? '实测连接中...'
                : 'Testing LLM...'
              : isZh
                ? '一键测试 LLM 连通性'
                : 'Test LLM Connection'}
          </button>
        </div>
        <form onSubmit={saveLlmConfig} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <select
            value={llmForm.providerType}
            onChange={(e) => setLlmForm({ ...llmForm, providerType: e.target.value })}
            className="rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 text-xs font-semibold sm:col-span-3"
          >
            <option value="openai-compatible">OpenAI 兼容 (Sophnet/DeepSeek)</option>
            <option value="openrouter">OpenRouter</option>
            <option value="anthropic-compatible">Anthropic 兼容 (Claude/MiniMax)</option>
          </select>
          <input
            value={llmForm.baseUrl}
            onChange={(e) => setLlmForm({ ...llmForm, baseUrl: e.target.value })}
            placeholder="Base URL"
            className="rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-xs sm:col-span-5"
          />
          <input
            value={llmForm.model}
            onChange={(e) => setLlmForm({ ...llmForm, model: e.target.value })}
            placeholder="Model ID"
            className="rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-xs sm:col-span-4"
          />
          <input
            type="password"
            value={llmForm.apiKey}
            onChange={(e) => setLlmForm({ ...llmForm, apiKey: e.target.value })}
            placeholder="Paste API Key"
            className="rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-xs sm:col-span-10"
          />
          <button
            type="submit"
            disabled={savingLlm}
            className="inline-flex items-center justify-center rounded-xl bg-[#141413] px-4 py-2 text-xs font-bold text-white hover:bg-[#2A2A26] sm:col-span-2 disabled:opacity-50"
          >
            {savingLlm ? (isZh ? '保存中...' : 'Saving...') : isZh ? '保存配置' : 'Save LLM'}
          </button>
        </form>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sources */}
        <section className="rounded-3xl border border-[#E7E4DC] bg-white p-6 lg:col-span-7">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#141413]">
            <GitBranch className="h-4 w-4 text-[#CA8A04]" />
            {opsText(locale,'kbSources')} · {sources.filter(s=>s.enabled).length} / {sources.length}
          </h2>

          {coverUsage && <p className="mb-3 text-xs text-stone-600">{opsText(locale,'coverLimit')} · {coverUsage.used} / {coverUsage.limit}</p>}
          {loading ? (
            <p className="py-8 text-center text-xs text-[#666259]">Loading...</p>
          ) : (
            <div className="space-y-2.5">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-mono text-xs font-bold text-[#141413]">
                        {opsText(locale,src.mediaType)} · {src.repo}
                      </span>
                      <span className="rounded border border-[#E7E4DC] bg-white px-1.5 py-0.5 font-mono text-[10px]">
                        {src.filePath}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B45309]">
                        <Star className="h-3 w-3 fill-current" />
                        {src.stars.toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#7A756A]">
                      {src.collectedCount} playbooks ·{' '}
                      {src.lastSyncedAt
                        ? new Date(src.lastSyncedAt).toLocaleString()
                        : 'Never synced'}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleSource(src)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${
                      src.enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-[#DFDCD2] bg-white text-[#666259]'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    {src.enabled ? (isZh ? '启用' : 'On') : isZh ? '停用' : 'Off'}
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={addSource} className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <input
              required
              value={newRepo}
              onChange={(e) => setNewRepo(e.target.value)}
              placeholder="owner/repo"
              className="flex-1 rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
            />
            <input
              value={newFile}
              onChange={(e) => setNewFile(e.target.value)}
              placeholder="README.md / JSON"
              className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-xs sm:w-36"
            />
            <select className="rounded-xl border border-stone-200 px-2 text-xs" value={mediaType} onChange={e=>setMediaType(e.target.value)}>
              <option value="image">{opsText(locale,'image')}</option>
              <option value="video">{opsText(locale,'video')}</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#141413] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              {isZh ? '添加' : 'Add'}
            </button>
          </form>
        </section>

        {/* Latest Run Terminal Log */}
        <section className="flex flex-col rounded-3xl border border-[#262522] bg-[#151513] p-5 text-[#EFECE4] lg:col-span-5">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-2 font-mono font-bold">
              <Terminal className="h-4 w-4 text-[#FACC15]" />
              {isZh ? '最近一次采集执行日志' : 'Latest Harvest Execution Log'}
            </span>
            {runs[0] && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />+{runs[0].playbooksAdded}
              </span>
            )}
          </div>
          <div className="max-h-72 flex-1 overflow-y-auto font-mono text-[11px] leading-relaxed text-[#D8D3C8]">
            {latestLogs.length === 0 ? (
              <p className="text-[#8E897E]">No harvest logs yet.</p>
            ) : (
              latestLogs.map((l, i) => (
                <div key={i} className="py-0.5">
                  <span className="mr-2 text-[#7A756A]">{l.time.slice(11, 19)}</span>
                  {l.message}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
