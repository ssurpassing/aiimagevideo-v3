'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save, CheckCircle2, Lock } from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';

type SettingItem = {
  key: string;
  label: string;
  labelZh: string;
  group: 'llm' | 'image' | 'search' | 'storage' | 'stripe' | 'oauth';
  secret?: boolean;
  placeholder?: string;
  configured: boolean;
  value: string;
};

const GROUPS: Array<{ id: SettingItem['group']; en: string; zh: string }> = [
  { id: 'llm', en: 'Agent Creative Director LLM', zh: 'Agent 策划大脑大模型' },
  { id: 'image', en: 'All Image & Video Models (Kie · Live Flagships)', zh: '全量生图与视频模型引擎 (Kie · 旗舰模型库)' },
  { id: 'search', en: 'Live Web & Visual Search (Serper.dev)', zh: '实时全网调研与图库搜索 (Serper)' },
  { id: 'storage', en: 'Cloudflare R2 Asset Storage', zh: 'Cloudflare R2 图床存储' },
  { id: 'stripe', en: 'Stripe Subscriptions & Webhook', zh: 'Stripe 支付与续费回调' },
  { id: 'oauth', en: 'Google OAuth Sign-In', zh: 'Google 一键登录 OAuth' },
];

export default function AdminSettingsPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [items, setItems] = useState<SettingItem[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings');
      const data = await res.json();
      if (res.ok) {
        const list: SettingItem[] = data.settings || [];
        setItems(list);
        const map: Record<string, string> = {};
        for (const it of list) map[it.key] = it.value;
        setValues(map);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setNotice({
        type: 'ok',
        text: isZh
          ? `配置已保存并即时刷新运行时缓存（更新 ${data.updatedCount} 项）`
          : `Saved & refreshed runtime cache (${data.updatedCount} fields updated)`,
      });
      await load();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Save error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-xs text-[#666259]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
        {isZh ? '加载系统运行时配置...' : 'Loading runtime settings...'}
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#141413]">
            {isZh ? '系统运行时密钥与配置中心' : 'System Runtime Configuration'}
          </h1>
          <p className="mt-0.5 text-xs text-[#666259]">
            {isZh
              ? '所有敏感密钥均采用掩码展示，未修改的星号项不会覆盖数据库原值，保存后热更新生效'
              : 'Sensitive secrets stay masked; untouched masked fields are preserved safely on save'}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2A2A26] disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FACC15]" />
          ) : (
            <Save className="h-3.5 w-3.5 text-[#FACC15]" />
          )}
          {isZh ? '保存全部配置' : 'Save Configuration'}
        </button>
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

      <div className="space-y-5">
        {GROUPS.map((g) => {
          const groupItems = items.filter((i) => i.group === g.id);
          return (
            <section
              key={g.id}
              className="rounded-3xl border border-[#E7E4DC] bg-white p-6"
            >
              <h2 className="mb-4 font-display text-sm font-bold text-[#141413]">
                {isZh ? g.zh : g.en}
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {groupItems.map((it) => (
                  <div key={it.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label className="font-semibold text-[#3D3A33]">
                        {isZh ? it.labelZh : it.label}
                      </label>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold ${
                          it.configured ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {it.secret && <Lock className="h-2.5 w-2.5" />}
                        {it.configured
                          ? isZh
                            ? '已配置'
                            : 'Configured'
                          : isZh
                            ? '未填写'
                            : 'Empty'}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={values[it.key] ?? ''}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [it.key]: e.target.value }))
                      }
                      placeholder={it.placeholder || it.key}
                      className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </form>
  );
}
