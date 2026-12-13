'use client';
import {opsText} from '@/lib/i18n/ui-extra';

import { useEffect, useState } from 'react';
import { Loader2, Image as ImageIcon, Layers, ExternalLink } from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';

type TasksData = {
  tasks: Array<{
    id: string;
    userEmail: string | null;
    model: string;
    provider: string;
    prompt?: string;
    scene: string;
    status: string;
    costCredits: number;
    errorMessage: string | null;
    imageUrl: string | null;
    createdAt: string;
  }>;
  boards: Array<{
    id: string;
    title: string;
    vertical: string;
    playbookSlug: string | null;
    assetCount: number;
    userEmail: string | null;
    updatedAt: string;
  }>;
};

export default function AdminTasksPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [data, setData] = useState<TasksData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'tasks' | 'boards'>('tasks');

  useEffect(() => {
    fetch('/api/admin/tasks')
      .then(async (r) => {
        const payload = await r.json().catch(() => null);
        if (!r.ok || !payload || !Array.isArray(payload.tasks) || !Array.isArray(payload.boards)) {
          throw new Error(payload?.error || `HTTP ${r.status}`);
        }
        setData(payload);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load tasks');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-xs text-[#666259]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
        {isZh ? '加载任务与画板数据...' : 'Loading render tasks & boards...'}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 px-6 py-10 text-center text-xs text-rose-700">
        {error || (isZh ? '加载任务数据失败' : 'Failed to load render tasks')}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#141413]">
          {isZh ? '出图任务与项目画板监控' : 'Render Tasks & Visual Boards'}
        </h1>
        <p className="mt-0.5 text-xs text-[#666259]">
          {isZh
            ? '审计 Nano Banana 2.1 / Pro 生图耗时、扣费与报错，以及用户创建的视觉画板'
            : 'Audit Nano Banana renders, credits consumed, failure diagnostics, and user visual boards'}
        </p>
      </div>

      <div className="inline-flex gap-1 rounded-xl border border-[#E7E4DC] bg-white p-1">
        <button
          onClick={() => setTab('tasks')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'tasks' ? 'bg-[#141413] text-[#FACC15]' : 'text-[#5C584F]'
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" />
          {isZh ? `出图任务 (${data.tasks.length})` : `Render Tasks (${data.tasks.length})`}
        </button>
        <button
          onClick={() => setTab('boards')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'boards' ? 'bg-[#141413] text-[#FACC15]' : 'text-[#5C584F]'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          {isZh ? `视觉画板 (${data.boards.length})` : `Visual Boards (${data.boards.length})`}
        </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-[#E7E4DC] bg-white">
        {tab === 'tasks' ? (
          data.tasks.length === 0 ? (
            <p className="py-14 text-center text-xs text-[#7A756A]">
              {isZh
                ? 'V3 新库尚无出图任务记录，前往 /studio 点击「立即出图」即可在此实时监控。'
                : 'No Nano Banana render tasks yet. Trigger a render in /studio to inspect live logs here.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase text-[#7A756A]">
                  <tr>
                    <th className="px-5 py-3">{isZh ? '成品预览' : 'Preview'}</th>
                    <th className="px-4 py-3">{isZh ? '模型 / 状态' : 'Model / Status'}</th>
                    <th className="px-4 py-3">{isZh ? '用户 / 积分' : 'User / Credits'}</th>
                    <th className="px-4 py-3">Prompt</th>
                    <th className="px-5 py-3">{isZh ? '时间' : 'Created'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE8]">
                  {data.tasks.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3">
                        {t.imageUrl ? (
                          <a href={t.imageUrl} target="_blank" rel="noreferrer" className="group relative block h-14 w-14 overflow-hidden rounded-xl border border-[#E7E4DC]">
                            <img src={t.imageUrl} alt="render" className="h-full w-full object-cover" />
                            <ExternalLink className="absolute right-1 top-1 h-3 w-3 text-white opacity-0 group-hover:opacity-100" />
                          </a>
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-[#DFDCD2] bg-[#FAF9F5] text-[10px] text-[#8E897E]">
                            {t.status}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#141413]">{t.model}</div>
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            t.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : t.status === 'failed'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {t.status}
                        </span>
                        {t.errorMessage && (
                          <div className="mt-1 max-w-[200px] truncate text-[10px] text-rose-600">
                            {t.errorMessage}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-[11px]">{t.userEmail || '—'}</div>
                        <div className="mt-0.5 font-mono text-[10.5px] font-bold text-[#9A6700]">
                          -{t.costCredits} credits
                        </div>
                      </td>
                      <td className="max-w-md px-4 py-3">
                        {['v3-studio','v3-stitch'].includes(t.scene) ?
                          <a className="text-teal-800 underline" href={'/admin/creations?task='+encodeURIComponent(t.id)}>{opsText(locale,'viewCreation')} ↗</a>
                          : <p className="whitespace-pre-wrap">{t.prompt}</p>}
                      </td>
                      <td className="px-5 py-3 text-[11px] text-[#7A756A]">
                        {new Date(t.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : data.boards.length === 0 ? (
          <p className="py-14 text-center text-xs text-[#7A756A]">
            {isZh
              ? '尚无已保存的用户项目画板（登录用户在 /studio 创建后会自动归档）。'
              : 'No saved project boards yet (boards auto-save for signed-in users in /studio).'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase text-[#7A756A]">
                <tr>
                  <th className="px-5 py-3">{isZh ? '画板标题' : 'Board Title'}</th>
                  <th className="px-4 py-3">{isZh ? '垂类' : 'Vertical'}</th>
                  <th className="px-4 py-3">{isZh ? '用户' : 'User'}</th>
                  <th className="px-4 py-3">{isZh ? '成片数' : 'Assets'}</th>
                  <th className="px-5 py-3">{isZh ? '更新时间' : 'Updated'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE8]">
                {data.boards.map((b) => (
                  <tr key={b.id}>
                    <td className="px-5 py-3 font-bold text-[#141413]"><a className="underline" href={'/admin/creations?session='+encodeURIComponent(b.id)}>{b.title} ↗</a></td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-[#FAF9F5] px-2 py-0.5 font-mono text-[10.5px] border border-[#E7E4DC]">
                        {b.vertical}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">{b.userEmail || 'Guest'}</td>
                    <td className="px-4 py-3 font-mono">{b.assetCount}</td>
                    <td className="px-5 py-3 text-[11px] text-[#7A756A]">
                      {new Date(b.updatedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
