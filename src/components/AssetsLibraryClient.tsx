'use client';

import { studioRequestError, studioText } from '@/lib/i18n/ui-extra';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  Film,
  FolderKanban,
  Heart,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useLocale } from './LocaleProvider';
import { getSprint2Messages } from '@/lib/studio/sprint2-i18n';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import { getHtmlLang } from '@/lib/i18n/locale';
import { VideoStitchModal } from './VideoStitchModal';

type AssetItem = {
  id: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  expiresAt?: string;
  model: string;
  modelName: string;
  prompt: string;
  title: string;
  aspectRatio: string;
  resolution: string;
  durationSec?: number;
  costCredits: number;
  sessionId?: string;
  favorite: boolean;
  createdAt: string;
};

type RefItem = {
  url: string;
  createdAt: string;
  sessionId?: string;
  usedCount: number;
};

type AssetsTab = 'all' | 'image' | 'video' | 'favorite' | 'refs';

function getDateBucket(iso: string): 'today' | 'yesterday' | 'thisWeek' | 'earlier' {
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ts = d.getTime();
  if (ts >= startToday) return 'today';
  if (ts >= startToday - 86_400_000) return 'yesterday';
  if (ts >= startToday - 7 * 86_400_000) return 'thisWeek';
  return 'earlier';
}

export function AssetsLibraryClient({
  authenticated,
}: {
  authenticated: boolean;
}) {
  const { locale } = useLocale();
  const s2 = getSprint2Messages(locale);
  const a = s2.assets;
  const v3s = getV3ExtraI18n(locale).studioExtra;
  const crUnit = getExtraMessages(locale).studioUi.crUnit;
  const htmlLang = getHtmlLang(locale);

  const [loading, setLoading] = useState(authenticated);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [references, setReferences] = useState<RefItem[]>([]);
  const [tab, setTab] = useState<AssetsTab>('all');
  const [query, setQuery] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [inspectAsset, setInspectAsset] = useState<AssetItem | null>(null);
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [extractingNextShot, setExtractingNextShot] = useState(false);
  const [stitchModalOpen, setStitchModalOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const loadAssets = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    try {
      const res = await fetch('/api/assets', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setAssets(data.assets || []);
      setReferences(data.references || []);
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const counts = useMemo(
    () => ({
      all: assets.length,
      image: assets.filter((x) => x.mediaType === 'image').length,
      video: assets.filter((x) => x.mediaType === 'video').length,
      favorite: assets.filter((x) => x.favorite).length,
      refs: references.length,
    }),
    [assets, references]
  );

  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((item) => {
      if (tab === 'image' && item.mediaType !== 'image') return false;
      if (tab === 'video' && item.mediaType !== 'video') return false;
      if (tab === 'favorite' && !item.favorite) return false;
      if (q) {
        return (
          item.prompt.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.modelName.toLowerCase().includes(q) ||
          item.model.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [assets, tab, query]);

  const groupedAssets = useMemo(() => {
    const order: Array<'today' | 'yesterday' | 'thisWeek' | 'earlier'> = [
      'today',
      'yesterday',
      'thisWeek',
      'earlier',
    ];
    const map: Record<string, AssetItem[]> = {
      today: [],
      yesterday: [],
      thisWeek: [],
      earlier: [],
    };
    for (const item of filteredAssets) {
      map[getDateBucket(item.createdAt)].push(item);
    }
    return order
      .filter((key) => map[key].length > 0)
      .map((key) => ({ key, label: a.groups[key], items: map[key] }));
  }, [filteredAssets, a.groups]);

  const toggleFavorite = async (item: AssetItem) => {
    const nextFav = !item.favorite;
    setAssets((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, favorite: nextFav } : x))
    );
    setInspectAsset((prev) =>
      prev && prev.id === item.id ? { ...prev, favorite: nextFav } : prev
    );
    try {
      await fetch(`/api/assets/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ favorite: nextFav }),
      });
    } catch {
      // revert on error
      setAssets((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, favorite: !nextFav } : x))
      );
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchDownload = () => {
    const chosen = assets.filter((x) => selectedIds.has(x.id));
    chosen.forEach((item, idx) => {
      setTimeout(() => {
        const link = document.createElement('a');
        link.href = item.mediaUrl;
        link.target = '_blank';
        link.rel = 'noreferrer';
        link.download = `aiimagevideo-${item.id.slice(0, 8)}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }, idx * 240);
    });
  };

  const handleRegenerate = async (item: AssetItem) => {
    setRegenerating(true);
    setNotice('');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: item.prompt,
          model: item.model,
          aspectRatio: item.aspectRatio,
          resolution: item.resolution,
          durationSec: item.durationSec,
          sessionId: item.sessionId,
          title: item.title,
        }),
      });
      if (!res.ok) return setNotice(studioRequestError(locale, res.status, 'retry'));
      window.dispatchEvent(new CustomEvent('aiiv:tasks-updated'));
      setNotice(
        studioText(locale, 'track')
      );
    } catch {
      setNotice(studioText(locale, 'retry'));
    } finally {
      setRegenerating(false);
    }
  };

  const handleContinueNextShotFromAsset = async (item: AssetItem) => {
    setExtractingNextShot(true);
    setNotice('');
    try {
      const res = await fetch('/api/videos/extract-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoUrl: item.mediaUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.frameUrl) {
        return setNotice(studioRequestError(locale, res.status, 'extractFail'));
      }
      const mission =
        locale === 'zh'
          ? `我已经截取了上一镜「${item.title}」的精确最后一帧并锁为本次视频首帧，请紧接着规划无缝衔接的下一镜头（Scene 2），延续相同的光线、色调与产品动作节奏。`
          : `I extracted the exact final frame of "${item.title}" as our First Frame reference. Storyboard the seamless next shot (Scene 2) matching lighting, color grade, and motion tempo.`;
      window.location.href = `/studio?ref=${encodeURIComponent(data.frameUrl)}&mode=video&mission=${encodeURIComponent(mission)}`;
    } catch {
      setNotice(studioText(locale, 'extractFail'));
    } finally {
      setExtractingNextShot(false);
    }
  };

  if (!authenticated) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-[#E6E3DA] bg-white p-10 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#141413] text-[#FACC15]">
            <Layers className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#141413]">
            {a.title}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#666259]">
            {a.signInPrompt}
          </p>
          <Link
            href="/sign-in?next=/assets"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#141413] px-6 py-3 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
          >
            {a.signInNow}
          </Link>
        </div>
        {stitchModalOpen && (
        <VideoStitchModal
          boardClips={assets
            .filter((x) => x.mediaType === 'video')
            .slice(0, 2)
            .map((x) => ({
              id: `asset-${x.id}`,
              url: x.mediaUrl,
              title: x.title,
              modelName: x.modelName,
              durationSec: x.durationSec,
              source: 'library',
            }))}
          onClose={() => setStitchModalOpen(false)}
          onStitched={() => {
            void loadAssets();
          }}
        />
      )}
    </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1520px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/studio"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#666259] hover:text-[#141413]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {a.backStudio}
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] sm:text-3xl">
            {a.title}
          </h1>
          <p className="mt-2 text-xs text-amber-800">{studioText(locale, 'retention')}</p>
          <p className="mt-1 text-sm text-[#5C584F]">{a.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {counts.video >= 1 && (
            <button
              type="button"
              onClick={() => setStitchModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C968] bg-[#FEFCE8] px-3.5 py-2 text-xs font-bold text-[#7A5908] transition hover:border-[#141413] hover:bg-[#141413] hover:text-[#FACC15]"
            >
              <Scissors className="h-3.5 w-3.5" />
              {v3s.stitchFilmFree}
            </button>
          )}
          {tab !== 'refs' && filteredAssets.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectMode((v) => !v);
                  setSelectedIds(new Set());
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  selectMode
                    ? 'border-[#141413] bg-[#141413] text-[#FACC15]'
                    : 'border-[#E2DFD5] bg-white text-[#141413] hover:border-[#141413]'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                {selectMode ? a.cancelSelect : a.selectMode}
              </button>

              {selectMode && selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={handleBatchDownload}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 py-2 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                >
                  <Download className="h-3.5 w-3.5" />
                  {a.batchDownload} ({selectedIds.size})
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filter Bar + Search */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E3DA] bg-white p-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'all', label: a.tabs.all, count: counts.all },
              { id: 'image', label: a.tabs.image, count: counts.image },
              { id: 'video', label: a.tabs.video, count: counts.video },
              { id: 'favorite', label: a.tabs.favorite, count: counts.favorite },
              { id: 'refs', label: a.tabs.refs, count: counts.refs },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setSelectMode(false);
                setSelectedIds(new Set());
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-[#141413] text-[#FACC15]'
                  : 'text-[#5C584F] hover:bg-[#FAF9F5] hover:text-[#141413]'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  tab === t.id
                    ? 'bg-white/15 text-[#FACC15]'
                    : 'bg-[#F2EFE8] text-[#7A756A]'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {tab !== 'refs' && (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E897E]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={a.searchPlaceholder}
              className="w-full rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] py-1.5 pl-8 pr-3 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Content Grid */}
      <div className="mt-6">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#CA8A04]" />
          </div>
        ) : tab === 'refs' ? (
          references.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#DFDCD2] bg-white py-16 text-center">
              <Layers className="mx-auto mb-3 h-7 w-7 text-[#CA8A04]" />
              <div className="text-sm font-bold text-[#141413]">{a.empty}</div>
              <p className="mt-1 text-xs text-[#666259]">{a.emptySub}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {references.map((ref) => (
                <div
                  key={ref.url}
                  className="group overflow-hidden rounded-2xl border border-[#E6E3DA] bg-white shadow-2xs transition hover:border-[#141413]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#FAF9F5]">
                    <img
                      src={ref.url}
                      alt="Reference"
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FACC15]">
                      ×{ref.usedCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 p-2.5">
                    <Link
                      href={`/studio?ref=${encodeURIComponent(ref.url)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-2.5 py-1 text-[10.5px] font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      {a.inspector.useAsRef}
                    </Link>
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg p-1 text-[#7A756A] hover:bg-[#FAF9F5] hover:text-[#141413]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : groupedAssets.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#DFDCD2] bg-white py-20 text-center">
            <Sparkles className="mx-auto mb-3 h-7 w-7 text-[#CA8A04]" />
            <div className="text-sm font-bold text-[#141413]">{a.empty}</div>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#666259]">
              {a.emptySub}
            </p>
            <Link
              href="/studio"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
            >
              {a.goCreate}
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedAssets.map((group) => (
              <section key={group.key}>
                <div className="mb-3 flex items-center gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#666259]">
                    {group.label}
                  </h2>
                  <span className="rounded-md bg-[#EFECE4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5C584F]">
                    {group.items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {group.items.map((item) => {
                    const isChecked = selectedIds.has(item.id);
                    return (
                      <article
                        key={item.id}
                        onClick={() => {
                          if (selectMode) {
                            toggleSelect(item.id);
                          } else {
                            setNotice('');
                            setInspectAsset(item);
                          }
                        }}
                        className={`group cursor-pointer overflow-hidden rounded-2xl border bg-white transition ${
                          isChecked
                            ? 'border-[#141413] ring-2 ring-[#141413]/20'
                            : 'border-[#E6E3DA] hover:border-[#141413] shadow-2xs'
                        }`}
                      >
                        <div className="relative aspect-[4/3] overflow-hidden bg-[#141413]/5">
                          {item.mediaType === 'video' ? (
                            <video
                              src={item.mediaUrl}
                              muted
                              loop
                              playsInline
                              onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                              onMouseLeave={(e) => e.currentTarget.pause()}
                              className="h-full w-full bg-black object-cover"
                            />
                          ) : (
                            <img
                              src={item.mediaUrl}
                              alt={item.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                            />
                          )}

                          {/* Top-left media badge or checkbox */}
                          <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                            {selectMode ? (
                              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#141413] text-[#FACC15] shadow-xs">
                                {isChecked ? (
                                  <Check className="h-4 w-4" />
                                ) : (
                                  <Square className="h-3.5 w-3.5 text-white/70" />
                                )}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FACC15] backdrop-blur-xs">
                                {item.mediaType === 'video' ? (
                                  <Film className="h-2.5 w-2.5" />
                                ) : (
                                  <ImageIcon className="h-2.5 w-2.5" />
                                )}
                                {item.mediaType === 'video'
                                  ? `${item.durationSec || 5}s`
                                  : item.resolution}
                              </span>
                            )}
                          </div>

                          {/* Top-right favorite heart */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void toggleFavorite(item);
                            }}
                            aria-label={studioText(locale, 'fav')}
                            className={`absolute right-2.5 top-2.5 rounded-full p-1.5 backdrop-blur-xs transition ${
                              item.favorite
                                ? 'bg-rose-500 text-white'
                                : 'bg-black/55 text-white opacity-0 hover:bg-black group-hover:opacity-100'
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${item.favorite ? 'fill-current' : ''}`}
                            />
                          </button>
                        </div>

                        <div className="p-3">
                          <div className="truncate text-xs font-bold text-[#141413]">
                            {item.title}
                          </div>
                          {item.expiresAt && <p className="mt-1 text-xs text-amber-800">
                            {studioText(locale, 'expires')} {new Date(item.expiresAt).toLocaleString(htmlLang)}
                          </p>}
                          <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#7A756A]">
                            <span className="truncate">{item.modelName}</span>
                            <span className="shrink-0">
                              {item.costCredits} {crUnit}
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Asset Inspector Modal */}
      {inspectAsset && (
        <div
          onClick={() => setInspectAsset(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="grid max-h-[92vh] w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-[#2E2D29] bg-white shadow-2xl lg:grid-cols-12"
          >
            {/* Left Media Preview */}
            <div className="flex items-center justify-center bg-[#141413] p-4 lg:col-span-7">
              {inspectAsset.mediaType === 'video' ? (
                <video
                  src={inspectAsset.mediaUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[75vh] w-full rounded-xl object-contain"
                />
              ) : (
                <img
                  src={inspectAsset.mediaUrl}
                  alt={inspectAsset.title}
                  className="max-h-[75vh] w-full rounded-xl object-contain"
                />
              )}
            </div>

            {/* Right Metadata & Actions */}
            <div className="flex flex-col justify-between overflow-y-auto p-5 lg:col-span-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#141413]">
                      {inspectAsset.title}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] text-[#7A756A]">
                      {new Date(inspectAsset.createdAt).toLocaleString(htmlLang)}
                      {inspectAsset.expiresAt && <> · {studioText(locale, 'expires')} {new Date(inspectAsset.expiresAt).toLocaleString(htmlLang)}</>}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectAsset(null)}
                    className="rounded-xl border border-[#E7E4DC] p-1.5 text-[#5C584F] hover:border-[#141413] hover:text-[#141413]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3 text-center">
                  <div>
                    <div className="text-[10px] font-semibold text-[#8A8579]">
                      {a.inspector.modelLabel}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11px] font-bold text-[#141413]">
                      {inspectAsset.modelName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-[#8A8579]">
                      {a.inspector.specLabel}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] font-bold text-[#141413]">
                      {inspectAsset.aspectRatio} · {inspectAsset.resolution}
                      {inspectAsset.durationSec ? ` · ${inspectAsset.durationSec}s` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-[#8A8579]">
                      {a.inspector.creditsLabel}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] font-bold text-[#9A6700]">
                      {inspectAsset.costCredits} {crUnit}
                    </div>
                  </div>
                </div>

                {/* Prompt Box */}
                <div className="rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#666259]">
                      {a.inspector.promptLabel}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(inspectAsset.prompt);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#141413]"
                    >
                      {copied ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copied ? a.inspector.copied : a.inspector.copyPrompt}
                    </button>
                  </div>
                  <p className="max-h-36 overflow-y-auto font-mono text-[11px] leading-relaxed text-[#3D3A33]">
                    {inspectAsset.prompt}
                  </p>
                </div>

                {notice && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-900">
                    {notice}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-5 space-y-2 border-t border-[#EFECE4] pt-4">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={inspectAsset.mediaUrl}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#141413] px-3 py-2.5 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {a.inspector.download}
                  </a>
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(inspectAsset)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                      inspectAsset.favorite
                        ? 'border-rose-300 bg-rose-50 text-rose-600'
                        : 'border-[#E2DFD5] bg-white text-[#141413] hover:border-[#141413]'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${inspectAsset.favorite ? 'fill-current' : ''}`}
                    />
                    {inspectAsset.favorite
                      ? a.inspector.favorited
                      : a.inspector.favorite}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {inspectAsset.model !== 'ffmpeg-stitch' ? (
                    <button
                      type="button"
                      disabled={regenerating}
                      onClick={() => void handleRegenerate(inspectAsset)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] px-3 py-2 text-[11.5px] font-bold text-[#141413] hover:border-[#141413] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`}
                      />
                      {regenerating
                        ? a.inspector.regenerating
                        : a.inspector.regenerate}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setInspectAsset(null);
                        setStitchModalOpen(true);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5C968] bg-[#FEFCE8] px-3 py-2 text-[11.5px] font-bold text-[#7A5908] hover:border-[#141413]"
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      {v3s.stitchMore}
                    </button>
                  )}

                  {inspectAsset.mediaType === 'image' ? (
                    <Link
                      href={`/studio?ref=${encodeURIComponent(inspectAsset.mediaUrl)}&mode=video&mission=${encodeURIComponent(
                        locale === 'zh'
                          ? `请以这张参考图作为视频首帧，为我策划 3 套高性价比商业广告视频方案（优先 Veo 3.1 Lite / Seedance 1.0 Pro Fast / Gemini Omni 1.2 Flash），保留商品主体与光影。`
                          : `Use this image as First Frame reference and direct 3 cost-smart commercial video concepts (Veo 3.1 Lite / Seedance 1.0 Pro Fast / Gemini Omni 1.2 Flash) preserving the product and lighting.`
                      )}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] px-3 py-2 text-[11.5px] font-bold text-[#141413] hover:border-[#141413]"
                    >
                      <Film className="h-3.5 w-3.5 text-[#CA8A04]" />
                      {a.inspector.toVideo}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={extractingNextShot}
                      onClick={() => void handleContinueNextShotFromAsset(inspectAsset)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] px-3 py-2 text-[11.5px] font-bold text-[#141413] hover:border-[#141413] disabled:opacity-50"
                    >
                      {extractingNextShot ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#CA8A04]" />
                      ) : (
                        <Scissors className="h-3.5 w-3.5 text-[#CA8A04]" />
                      )}
                      {v3s.continueNextShot}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {inspectAsset.mediaType === 'image' && (
                    <Link
                      href={`/studio?ref=${encodeURIComponent(inspectAsset.mediaUrl)}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-white px-3 py-2 text-[11.5px] font-semibold text-[#3D3A33] hover:border-[#141413] hover:text-[#141413]"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {a.inspector.useAsRef}
                    </Link>
                  )}
                  {inspectAsset.sessionId && (
                    <Link
                      href={`/studio?session=${encodeURIComponent(inspectAsset.sessionId)}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-white px-3 py-2 text-[11.5px] font-semibold text-[#3D3A33] hover:border-[#141413] hover:text-[#141413]"
                    >
                      <FolderKanban className="h-3.5 w-3.5 text-[#CA8A04]" />
                      {a.inspector.openBoard}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {stitchModalOpen && (
        <VideoStitchModal
          boardClips={assets
            .filter((x) => x.mediaType === 'video')
            .slice(0, 2)
            .map((x) => ({
              id: `asset-${x.id}`,
              url: x.mediaUrl,
              title: x.title,
              modelName: x.modelName,
              durationSec: x.durationSec,
              source: 'library',
            }))}
          onClose={() => setStitchModalOpen(false)}
          onStitched={() => {
            void loadAssets();
          }}
        />
      )}
    </main>
  );
}
