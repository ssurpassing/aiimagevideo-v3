'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  Loader2,
  X,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';

type AdminPlaybook = {
  id: string;
  slug: string;
  title: string;
  titleZh: string;
  summary: string;
  vertical: string;
  modelFamily: string;
  aspectRatio: string;
  qualityScore: number;
  previewImageUrl: string;
  referenceImageUrl: string;
  promptTemplate: string;
  techniquesJson: string[];
  sourceRepo: string;
  status: 'published' | 'draft' | 'archived';
  updatedAt: string;
};

const VERTICAL_OPTIONS = [
  'product-photo',
  'commercial-ad',
  'packaging',
  'material-background',
  'ecommerce',
  '3d-product',
  'brand-poster',
  'portrait-photo',
  'social-media',
  'transparent-asset',
  'creative-art',
];

export default function AdminPlaybooksPage() {
  const { locale } = useLocale();
  const isZh = locale === 'zh';

  const [items, setItems] = useState<AdminPlaybook[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('status') === 'draft' ? 'draft' : 'all');
  const [verticalFilter, setVerticalFilter] = useState('all');
  const [notice, setNotice] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // Create / Edit Modal
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    titleZh: '',
    summary: '',
    vertical: 'ecommerce',
    modelFamily: 'nano-banana-2-1',
    aspectRatio: '4:5',
    qualityScore: 92,
    previewImageUrl: '',
    promptTemplate: '',
    status: 'published' as 'published' | 'draft' | 'archived',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (verticalFilter !== 'all') params.set('vertical', verticalFilter);
      const res = await fetch(`/api/admin/playbooks?${params.toString()}`);
      const data = await res.json();
      if (res.ok) setItems(data.playbooks || []);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, verticalFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: '',
      titleZh: '',
      summary: '',
      vertical: 'ecommerce',
      modelFamily: 'nano-banana-2-1',
      aspectRatio: '4:5',
      qualityScore: 92,
      previewImageUrl: '',
      promptTemplate: '',
      status: 'published',
    });
    setModalMode('create');
  };

  const openEdit = (pb: AdminPlaybook) => {
    setEditingId(pb.id);
    setForm({
      title: pb.title,
      titleZh: pb.titleZh || '',
      summary: pb.summary || '',
      vertical: pb.vertical || 'ecommerce',
      modelFamily: pb.modelFamily || 'nano-banana-2-1',
      aspectRatio: pb.aspectRatio || '4:5',
      qualityScore: pb.qualityScore ?? 85,
      previewImageUrl: pb.previewImageUrl || '',
      promptTemplate: pb.promptTemplate || '',
      status: pb.status || 'published',
    });
    setModalMode('edit');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const isEdit = modalMode === 'edit' && editingId;
      const res = await fetch('/api/admin/playbooks', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEdit ? { id: editingId, ...form } : form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setNotice({
        type: 'ok',
        text: isEdit
          ? isZh
            ? 'Playbook 已保存更新'
            : 'Playbook updated'
          : isZh
            ? `新建 Playbook 成功 (${data.slug})`
            : `Created new Playbook (${data.slug})`,
      });
      setModalMode(null);
      await load();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Error' });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (pb: AdminPlaybook) => {
    const nextStatus = pb.status === 'published' ? 'draft' : 'published';
    const res = await fetch('/api/admin/playbooks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: pb.id, status: nextStatus }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((x) => (x.id === pb.id ? { ...x, status: nextStatus } : x))
      );
    }
  };

  const handleDelete = async (pb: AdminPlaybook) => {
    if (!confirm(`Delete "${pb.title}"?`)) return;
    const res = await fetch(`/api/admin/playbooks?id=${encodeURIComponent(pb.id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setItems((prev) => prev.filter((x) => x.id !== pb.id));
      setNotice({
        type: 'ok',
        text: isZh ? `已删除 ${pb.title}` : `Deleted ${pb.title}`,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#141413]">
            {isZh ? 'Playbooks 与 pSEO 内容管理' : 'Playbooks & pSEO Content CMS'}
          </h1>
          <p className="mt-0.5 text-xs text-[#666259]">
            {isZh
              ? '人工精编、调整质量权重、上/下架可收录攻略页（已发布条目自动进入 /sitemap.xml 与 Agent RAG）'
              : 'Curate, score, publish/unpublish, or author new visual playbooks powering both Google pSEO and Agent RAG'}
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2A2A26]"
        >
          <Plus className="h-3.5 w-3.5 text-[#FACC15]" />
          {isZh ? '手动新建精选攻略' : 'New Curated Playbook'}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#E7E4DC] bg-white p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A756A]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isZh ? '搜索标题 / Slug / 简介...' : 'Search title, slug, summary...'}
            className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] py-2 pl-8 pr-3 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 text-xs font-semibold"
        >
          <option value="all">{isZh ? '全部状态' : 'All Statuses'}</option>
          <option value="published">{isZh ? '已发布 (Published)' : 'Published'}</option>
          <option value="draft">{isZh ? '草稿 (Draft)' : 'Draft'}</option>
          <option value="archived">{isZh ? '已归档 (Archived)' : 'Archived'}</option>
        </select>

        <select
          value={verticalFilter}
          onChange={(e) => setVerticalFilter(e.target.value)}
          className="rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 text-xs font-semibold"
        >
          <option value="all">{isZh ? '全部垂类' : 'All Verticals'}</option>
          {VERTICAL_OPTIONS.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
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

      {/* Table */}
      <div className="overflow-hidden rounded-3xl border border-[#E7E4DC] bg-white">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-[#666259]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
            {isZh ? '加载 Playbooks...' : 'Loading playbooks...'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EFECE4] bg-[#FAF9F5] text-[11px] font-bold uppercase text-[#7A756A]">
                <tr>
                  <th className="px-5 py-3">{isZh ? '封面 & 标题' : 'Playbook'}</th>
                  <th className="px-4 py-3">{isZh ? '垂类 / 画幅' : 'Vertical'}</th>
                  <th className="px-4 py-3">{isZh ? '质量分' : 'Score'}</th>
                  <th className="px-4 py-3">{isZh ? '状态' : 'Status'}</th>
                  <th className="px-5 py-3 text-right">{isZh ? '操作' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFE8]">
                {items.map((pb) => {
                  const thumb = pb.previewImageUrl || pb.referenceImageUrl;
                  return (
                    <tr key={pb.id} className="hover:bg-[#FAF9F5]/60">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={pb.title}
                              loading="lazy"
                              decoding="async"
                              className="h-11 w-14 shrink-0 rounded-lg border border-[#E7E4DC] object-cover"
                            />
                          ) : (
                            <div className="dot-grid flex h-11 w-14 shrink-0 items-center justify-center rounded-lg border border-[#E7E4DC] font-mono text-[9px] text-[#8E897E]">
                              NO IMG
                            </div>
                          )}
                          <div className="min-w-0 max-w-md">
                            <div className="truncate font-bold text-[#141413]">
                              {isZh ? pb.titleZh || pb.title : pb.title}
                            </div>
                            <div className="truncate font-mono text-[10.5px] text-[#7A756A]">
                              /playbooks/{pb.slug}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-[#FAF9F5] px-2 py-0.5 font-mono text-[10.5px] font-semibold border border-[#E7E4DC]">
                          {pb.vertical}
                        </span>
                        <div className="mt-0.5 font-mono text-[10px] text-[#8E897E]">
                          {pb.aspectRatio} · {pb.modelFamily}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#9A6700]">
                        {pb.qualityScore}/100
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => togglePublish(pb)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                            pb.status === 'published'
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border border-[#DFDCD2] bg-[#FAF9F5] text-[#666259]'
                          }`}
                        >
                          {pb.status === 'published' ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <EyeOff className="h-3 w-3" />
                          )}
                          {pb.status}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/playbooks/${pb.slug}`}
                            target="_blank"
                            title="Preview SEO page"
                            className="rounded-lg border border-[#E7E4DC] bg-white p-1.5 text-[#5C584F] hover:border-[#141413] hover:text-[#141413]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            onClick={() => openEdit(pb)}
                            title="Edit"
                            className="rounded-lg border border-[#E7E4DC] bg-white p-1.5 text-[#141413] hover:border-[#141413]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(pb)}
                            title="Delete"
                            className="rounded-lg border border-[#E7E4DC] bg-white p-1.5 text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E7E4DC] bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#141413]">
                {modalMode === 'create'
                  ? isZh
                    ? '新建精选 Playbook 攻略页'
                    : 'Create New Curated Playbook'
                  : isZh
                    ? '编辑 Playbook 内容'
                    : 'Edit Playbook'}
              </h2>
              <button
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-[#7A756A] hover:bg-[#F5F3ED]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">English Title (SEO H1)</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 focus:border-[#141413] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">中文标题</label>
                  <input
                    value={form.titleZh}
                    onChange={(e) => setForm({ ...form, titleZh: e.target.value })}
                    className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 focus:border-[#141413] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Summary (Meta Description)</label>
                <input
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 focus:border-[#141413] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-semibold">Vertical</label>
                  <select
                    value={form.vertical}
                    onChange={(e) => setForm({ ...form, vertical: e.target.value })}
                    className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-2.5 py-2"
                  >
                    {VERTICAL_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Ratio</label>
                  <input
                    value={form.aspectRatio}
                    onChange={(e) => setForm({ ...form, aspectRatio: e.target.value })}
                    className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Score (0-100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.qualityScore}
                    onChange={(e) =>
                      setForm({ ...form, qualityScore: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-2.5 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as 'published' | 'draft' | 'archived',
                      })
                    }
                    className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-2.5 py-2"
                  >
                    <option value="published">published</option>
                    <option value="draft">draft</option>
                    <option value="archived">archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold">Preview Image URL</label>
                <input
                  value={form.previewImageUrl}
                  onChange={(e) =>
                    setForm({ ...form, previewImageUrl: e.target.value })
                  }
                  placeholder="/playbooks/showcase-...jpg or https://..."
                  className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-2 font-mono focus:border-[#141413] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold">Nano Banana Prompt Template</label>
                <textarea
                  required
                  rows={6}
                  value={form.promptTemplate}
                  onChange={(e) =>
                    setForm({ ...form, promptTemplate: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] p-3 font-mono text-[11.5px] leading-relaxed focus:border-[#141413] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-[#DFDCD2] bg-white px-4 py-2 font-semibold text-[#4E4A42]"
                >
                  {isZh ? '取消' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-5 py-2 font-bold text-white hover:bg-[#2A2A26] disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isZh ? '保存发布' : 'Save Playbook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
