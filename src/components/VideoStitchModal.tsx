'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLocale } from './LocaleProvider';
import type { Locale } from '@/lib/i18n/locale';

export type StitchableClip = {
  id: string;
  url: string;
  title: string;
  modelName?: string;
  durationSec?: number;
  source: 'board' | 'library';
};

type StitchStrings = {
  title: string;
  subtitle: string;
  freeTag: string;
  timelineTitle: string;
  timelineEmpty: string;
  libraryTitle: string;
  libraryEmpty: string;
  loadingClips: string;
  fromBoard: string;
  fromLibrary: string;
  transitionLabel: string;
  cutLabel: string;
  cutDesc: string;
  fadeLabel: string;
  fadeDesc: string;
  filmTitleLabel: string;
  filmTitlePlaceholder: string;
  stitchBtn: string;
  stitchingBtn: string;
  needTwoClips: string;
  resultReady: string;
  savedToAssets: string;
  downloadMp4: string;
  stitchAnother: string;
  addClip: string;
  addedClip: string;
};

const STITCH_I18N: Record<Locale, StitchStrings> = {
  zh: {
    title: '拼接合成完整短片',
    subtitle: '自由组合当前画板或历史作品中的多个视频镜头，自动统一画幅与音轨并导出完整 MP4。',
    freeTag: '免费 · 0 积分',
    timelineTitle: '合成时间轴（按播放顺序）',
    timelineEmpty: '从右侧点击添加至少 2 个视频镜头（例如 Scene 1 + Scene 2）',
    libraryTitle: '可选视频镜头库',
    libraryEmpty: '暂无已生成的视频片段，请先在画板上生成至少 2 段视频。',
    loadingClips: '正在加载你的视频库...',
    fromBoard: '当前画板',
    fromLibrary: '我的作品',
    transitionLabel: '转场衔接',
    cutLabel: '硬切直连 (0ms)',
    cutDesc: '适合尾帧续拍，零延迟无缝衔接',
    fadeLabel: '电影叠化 (0.4s)',
    fadeDesc: '画面与音频柔和淡入淡出',
    filmTitleLabel: '成片标题',
    filmTitlePlaceholder: '例如：品牌广告完整版（镜头 1+2）',
    stitchBtn: '免费合成完整短片 (0 积分)',
    stitchingBtn: '正在统一画幅并合成 MP4...',
    needTwoClips: '请至少添加 2 段视频片段',
    resultReady: '完整短片已合成完毕！',
    savedToAssets: '已自动永久保存至「我的作品」与 R2 云端',
    downloadMp4: '下载完整 MP4',
    stitchAnother: '继续微调顺序再合成',
    addClip: '加入时间轴',
    addedClip: '已加入',
  },
  en: {
    title: 'Stitch Multi-Scene Film',
    subtitle: 'Combine clips from this board or My Assets into one continuous MP4 with normalized resolution & audio.',
    freeTag: 'Free · 0 Credits',
    timelineTitle: 'Playback Sequence',
    timelineEmpty: 'Pick at least 2 video clips on the right (e.g., Scene 1 + Scene 2)',
    libraryTitle: 'Available Video Clips',
    libraryEmpty: 'No rendered video clips yet. Generate at least 2 video scenes first.',
    loadingClips: 'Loading your video library...',
    fromBoard: 'This Board',
    fromLibrary: 'My Assets',
    transitionLabel: 'Transition',
    cutLabel: 'Hard Cut (0ms)',
    cutDesc: 'Best for last-frame handoff continuity',
    fadeLabel: 'Crossfade (0.4s)',
    fadeDesc: 'Smooth visual & audio dissolve',
    filmTitleLabel: 'Output Title',
    filmTitlePlaceholder: 'e.g. Brand Commercial Full Cut (Scene 1+2)',
    stitchBtn: 'Stitch Full Film (Free · 0 cr)',
    stitchingBtn: 'Normalizing & stitching MP4...',
    needTwoClips: 'Select at least 2 video clips',
    resultReady: 'Your stitched commercial is ready!',
    savedToAssets: 'Saved permanently to My Assets & R2 cloud storage',
    downloadMp4: 'Download Full MP4',
    stitchAnother: 'Adjust Sequence & Stitch Again',
    addClip: 'Add',
    addedClip: 'Added',
  },
  ja: {
    title: '複数シーンを1本の動画に結合',
    subtitle: 'ボードや作品ライブラリの複数クリップを解像度・音声統一でシームレスにMP4結合します。',
    freeTag: '無料 · 0クレジット',
    timelineTitle: '再生シーケンス',
    timelineEmpty: '右側から2本以上の動画クリップを追加してください（例: Scene 1 + Scene 2）',
    libraryTitle: '利用可能な動画クリップ',
    libraryEmpty: '生成済みの動画がありません。まず2本以上の動画を生成してください。',
    loadingClips: '動画ライブラリを読み込み中...',
    fromBoard: '現在のボード',
    fromLibrary: 'マイ作品',
    transitionLabel: 'トランジション',
    cutLabel: 'ハードカット (0ms)',
    cutDesc: '最終フレーム継続に最適なシームレス接続',
    fadeLabel: 'クロスフェード (0.4s)',
    fadeDesc: '映像と音声を滑らかに切り替え',
    filmTitleLabel: '作品タイトル',
    filmTitlePlaceholder: '例：ブランドCM完全版（Scene 1+2）',
    stitchBtn: '完全版MP4を結合（無料・0cr）',
    stitchingBtn: '解像度・音声を統一して結合中...',
    needTwoClips: '2本以上のクリップを選択してください',
    resultReady: '結合動画が完成しました！',
    savedToAssets: 'マイ作品およびR2クラウドに自動保存されました',
    downloadMp4: '完全版MP4をダウンロード',
    stitchAnother: '順番を調整して再結合',
    addClip: '追加',
    addedClip: '追加済',
  },
  ko: {
    title: '멀티 씬 영상 이어붙이기',
    subtitle: '현재 보드 또는 내 작품의 여러 영상 클립을 해상도와 오디오를 통일해 하나의 MP4로 합칩니다.',
    freeTag: '무료 · 0 크레딧',
    timelineTitle: '재생 순서 타임라인',
    timelineEmpty: '오른쪽에서 최소 2개 이상의 영상 클립을 추가하세요 (예: Scene 1 + Scene 2)',
    libraryTitle: '사용 가능한 영상 클립',
    libraryEmpty: '생성된 영상이 없습니다. 먼저 2개 이상의 영상을 생성해 주세요.',
    loadingClips: '영상 라이브러리 불러오는 중...',
    fromBoard: '현재 보드',
    fromLibrary: '내 작품',
    transitionLabel: '전환 효과',
    cutLabel: '하드 컷 (0ms)',
    cutDesc: '마지막 프레임 이어찍기에 최적',
    fadeLabel: '크로스페이드 (0.4s)',
    fadeDesc: '화면과 오디오를 부드럽게 전환',
    filmTitleLabel: '완성 영상 제목',
    filmTitlePlaceholder: '예: 브랜드 광고 풀버전 (Scene 1+2)',
    stitchBtn: '완성 영상 합치기 (무료 · 0cr)',
    stitchingBtn: '영상 규격 통일 및 합치는 중...',
    needTwoClips: '최소 2개의 클립을 선택해 주세요',
    resultReady: '완성된 영상이 준비되었습니다!',
    savedToAssets: '내 작품과 R2 클라우드에 영구 저장되었습니다',
    downloadMp4: '완성 MP4 다운로드',
    stitchAnother: '순서 수정 후 다시 합치기',
    addClip: '추가',
    addedClip: '추가됨',
  },
  es: {
    title: 'Unir Escenas en un Solo Video',
    subtitle: 'Combina clips de este tablero o Mis Obras en un único MP4 continuo con resolución y audio unificados.',
    freeTag: 'Gratis · 0 Créditos',
    timelineTitle: 'Secuencia de Reproducción',
    timelineEmpty: 'Añade al menos 2 clips desde la derecha (ej. Escena 1 + Escena 2)',
    libraryTitle: 'Clips de Video Disponibles',
    libraryEmpty: 'Aún no hay videos renderizados. Genera al menos 2 escenas primero.',
    loadingClips: 'Cargando tu biblioteca de videos...',
    fromBoard: 'Este Tablero',
    fromLibrary: 'Mis Obras',
    transitionLabel: 'Transición',
    cutLabel: 'Corte Directo (0ms)',
    cutDesc: 'Ideal para continuidad de último fotograma',
    fadeLabel: 'Fundido (0.4s)',
    fadeDesc: 'Transición suave de video y audio',
    filmTitleLabel: 'Título del Video',
    filmTitlePlaceholder: 'ej. Comercial Completo (Escena 1+2)',
    stitchBtn: 'Unir Video Completo (Gratis · 0 cr)',
    stitchingBtn: 'Unificando y renderizando MP4...',
    needTwoClips: 'Selecciona al menos 2 clips',
    resultReady: '¡Tu video completo está listo!',
    savedToAssets: 'Guardado permanentemente en Mis Obras y R2',
    downloadMp4: 'Descargar MP4 Completo',
    stitchAnother: 'Ajustar Orden y Unir Otra Vez',
    addClip: 'Añadir',
    addedClip: 'Añadido',
  },
  fr: {
    title: 'Assembler Plusieurs Scènes Vidéo',
    subtitle: 'Combinez des clips de ce tableau ou de Mes Créations en un MP4 continu avec résolution et audio harmonisés.',
    freeTag: 'Gratuit · 0 Crédit',
    timelineTitle: 'Séquence de Lecture',
    timelineEmpty: 'Ajoutez au moins 2 clips à droite (ex. Scène 1 + Scène 2)',
    libraryTitle: 'Clips Vidéo Disponibles',
    libraryEmpty: 'Aucune vidéo générée pour le moment. Générez au moins 2 scènes.',
    loadingClips: 'Chargement de vos vidéos...',
    fromBoard: 'Ce Tableau',
    fromLibrary: 'Mes Créations',
    transitionLabel: 'Transition',
    cutLabel: 'Coupe Franche (0ms)',
    cutDesc: 'Idéal pour la continuité dernière image',
    fadeLabel: 'Fondu Enchaîné (0.4s)',
    fadeDesc: 'Transition fluide image et audio',
    filmTitleLabel: 'Titre du Film',
    filmTitlePlaceholder: 'ex. Spot Complet (Scène 1+2)',
    stitchBtn: 'Assembler le Film (Gratuit · 0 cr)',
    stitchingBtn: 'Assemblage MP4 en cours...',
    needTwoClips: 'Sélectionnez au moins 2 clips',
    resultReady: 'Votre vidéo complète est prête !',
    savedToAssets: 'Enregistrée dans Mes Créations et sur R2',
    downloadMp4: 'Télécharger le MP4',
    stitchAnother: 'Modifier l’ordre et réassembler',
    addClip: 'Ajouter',
    addedClip: 'Ajouté',
  },
};

export function VideoStitchModal({
  boardClips,
  sessionId,
  defaultTitle,
  onClose,
  onStitched,
}: {
  boardClips: StitchableClip[];
  sessionId?: string;
  defaultTitle?: string;
  onClose: () => void;
  onStitched?: (result: { videoUrl: string; title: string; totalDurationSec: number }) => void;
}) {
  const { locale } = useLocale();
  const tx = STITCH_I18N[locale] || STITCH_I18N.en;

  const [libraryClips, setLibraryClips] = useState<StitchableClip[]>([]);
  const [loadingLib, setLoadingLib] = useState(true);
  const [sequence, setSequence] = useState<StitchableClip[]>(() => boardClips.slice(0, 4));
  const [transition, setTransition] = useState<'cut' | 'crossfade'>('cut');
  const [filmTitle, setFilmTitle] = useState(defaultTitle || '');
  const [stitching, setStitching] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    videoUrl: string;
    totalDurationSec: number;
    title: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/assets', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.assets) return;
        const videos: StitchableClip[] = (data.assets as Array<{
          id: string;
          mediaType: string;
          mediaUrl: string;
          title: string;
          modelName?: string;
          durationSec?: number;
        }>)
          .filter((a) => a.mediaType === 'video' && a.mediaUrl)
          .map((a) => ({
            id: `lib-${a.id}`,
            url: a.mediaUrl,
            title: a.title || 'Video Clip',
            modelName: a.modelName,
            durationSec: a.durationSec,
            source: 'library',
          }));
        setLibraryClips(videos);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingLib(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Deduplicate available clips by URL, keeping board clips first
  const availableClips = useMemo(() => {
    const seen = new Set<string>();
    const out: StitchableClip[] = [];
    for (const c of [...boardClips, ...libraryClips]) {
      if (!c.url || seen.has(c.url)) continue;
      seen.add(c.url);
      out.push(c);
    }
    return out;
  }, [boardClips, libraryClips]);

  const addClip = (clip: StitchableClip) => {
    if (sequence.length >= 8) return;
    setSequence((prev) => [...prev, { ...clip, id: `${clip.id}-${Date.now()}` }]);
  };

  const removeAt = (idx: number) => {
    setSequence((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveClip = (idx: number, dir: -1 | 1) => {
    setSequence((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const estDuration = useMemo(() => {
    const raw = sequence.reduce((s, c) => s + (c.durationSec || 5), 0);
    if (transition === 'crossfade' && sequence.length >= 2) {
      return Math.max(1, Math.round((raw - (sequence.length - 1) * 0.4) * 10) / 10);
    }
    return Math.round(raw * 10) / 10;
  }, [sequence, transition]);

  const handleStitch = async () => {
    if (sequence.length < 2 || stitching) return;
    setStitching(true);
    setError('');
    try {
      const res = await fetch('/api/videos/stitch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clips: sequence.map((c) => ({ url: c.url, title: c.title })),
          transition,
          title: filmTitle.trim() || undefined,
          sessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to stitch videos');
      const done = {
        videoUrl: data.videoUrl as string,
        totalDurationSec: Number(data.totalDurationSec || estDuration),
        title: (data.title as string) || filmTitle || 'Stitched Film',
      };
      setResult(done);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('aiiv:tasks-updated'));
      }
      onStitched?.(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stitch failed');
    } finally {
      setStitching(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#2E2D29] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EFECE4] bg-[#FAF9F5] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Scissors className="h-4 w-4 text-[#CA8A04]" />
              <h2 className="font-display text-base font-bold text-[#141413]">{tx.title}</h2>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                {tx.freeTag}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#666259]">{tx.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E7E4DC] bg-white p-1.5 text-[#5C584F] hover:border-[#141413] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {result ? (
          <div className="flex flex-1 flex-col items-center gap-4 overflow-y-auto p-6">
            <div className="flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {tx.resultReady} ({result.totalDurationSec}s)
              </span>
            </div>
            <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E6E3DA] bg-black shadow-lg">
              <video
                src={result.videoUrl}
                controls
                autoPlay
                loop
                playsInline
                className="max-h-[52vh] w-full object-contain"
              />
            </div>
            <p className="text-xs text-[#666259]">{tx.savedToAssets}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a
                href={result.videoUrl}
                download={`${result.title}.mp4`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-bold text-[#FACC15] hover:bg-[#2A2A26]"
              >
                <Download className="h-4 w-4" />
                {tx.downloadMp4}
              </a>
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-white px-4 py-2.5 text-xs font-bold text-[#141413] hover:border-[#141413]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#CA8A04]" />
                {tx.stitchAnother}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-1 gap-0 overflow-hidden lg:grid-cols-12">
            {/* Left: Ordered Timeline & Controls */}
            <div className="flex flex-col justify-between overflow-y-auto border-b border-[#EFECE4] p-5 lg:col-span-6 lg:border-b-0 lg:border-r">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#141413]">
                    {tx.timelineTitle} ({sequence.length}/8)
                  </span>
                  {sequence.length > 0 && (
                    <span className="rounded-md bg-[#FEF9E7] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#9A6700]">
                      ~{estDuration}s
                    </span>
                  )}
                </div>

                {sequence.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#D6D1C4] bg-[#FAF9F5] px-4 py-10 text-center text-xs text-[#7A756A]">
                    <Film className="mx-auto mb-2 h-6 w-6 text-[#CA8A04]" />
                    {tx.timelineEmpty}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sequence.map((clip, idx) => (
                      <div
                        key={clip.id}
                        className="flex items-center gap-2.5 rounded-2xl border border-[#E6E3DA] bg-[#FAF9F5] p-2"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#141413] font-mono text-[11px] font-bold text-[#FACC15]">
                          {idx + 1}
                        </span>
                        <video
                          src={clip.url}
                          muted
                          playsInline
                          className="h-12 w-16 shrink-0 rounded-lg bg-black object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-[#141413]">
                            {clip.title}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-[#7A756A]">
                            {clip.modelName || 'Video'} · {clip.durationSec || 5}s
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveClip(idx, -1)}
                            className="rounded-lg border border-[#E2DFD5] bg-white p-1 text-[#5C584F] hover:border-[#141413] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sequence.length - 1}
                            onClick={() => moveClip(idx, 1)}
                            className="rounded-lg border border-[#E2DFD5] bg-white p-1 text-[#5C584F] hover:border-[#141413] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeAt(idx)}
                            className="rounded-lg border border-[#E2DFD5] bg-white p-1 text-rose-600 hover:border-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Transition Mode */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-[#5C584F]">
                    {tx.transitionLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTransition('cut')}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        transition === 'cut'
                          ? 'border-[#141413] bg-[#141413] text-white'
                          : 'border-[#E6E3DA] bg-white text-[#141413] hover:border-[#141413]'
                      }`}
                    >
                      <div className="text-xs font-bold">{tx.cutLabel}</div>
                      <div
                        className={`mt-0.5 text-[10px] ${
                          transition === 'cut' ? 'text-white/75' : 'text-[#7A756A]'
                        }`}
                      >
                        {tx.cutDesc}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransition('crossfade')}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        transition === 'crossfade'
                          ? 'border-[#141413] bg-[#141413] text-white'
                          : 'border-[#E6E3DA] bg-white text-[#141413] hover:border-[#141413]'
                      }`}
                    >
                      <div className="text-xs font-bold">{tx.fadeLabel}</div>
                      <div
                        className={`mt-0.5 text-[10px] ${
                          transition === 'crossfade' ? 'text-white/75' : 'text-[#7A756A]'
                        }`}
                      >
                        {tx.fadeDesc}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Output Title */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#5C584F]">
                    {tx.filmTitleLabel}
                  </label>
                  <input
                    value={filmTitle}
                    onChange={(e) => setFilmTitle(e.target.value)}
                    placeholder={tx.filmTitlePlaceholder}
                    className="w-full rounded-xl border border-[#E2DFD5] bg-[#FAF9F5] px-3 py-2 text-xs text-[#141413] focus:border-[#141413] focus:bg-white focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    {error}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={sequence.length < 2 || stitching}
                onClick={() => void handleStitch()}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] py-3 text-xs font-bold text-[#FACC15] transition hover:bg-[#2A2A26] disabled:opacity-40"
              >
                {stitching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{tx.stitchingBtn}</span>
                  </>
                ) : (
                  <>
                    <Scissors className="h-4 w-4" />
                    <span>{sequence.length < 2 ? tx.needTwoClips : tx.stitchBtn}</span>
                  </>
                )}
              </button>
            </div>

            {/* Right: Available Video Library (Current Board + My Assets) */}
            <div className="flex flex-col overflow-y-auto bg-[#FAF9F5] p-5 lg:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-[#141413]">
                  {tx.libraryTitle} ({availableClips.length})
                </span>
              </div>

              {loadingLib && availableClips.length === 0 ? (
                <div className="flex flex-1 items-center justify-center py-12 text-xs text-[#7A756A]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#CA8A04]" />
                  {tx.loadingClips}
                </div>
              ) : availableClips.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFDCD2] bg-white p-8 text-center text-xs text-[#7A756A]">
                  <Film className="mb-2 h-6 w-6 text-[#CA8A04]" />
                  {tx.libraryEmpty}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {availableClips.map((clip) => {
                    const countInSeq = sequence.filter((s) => s.url === clip.url).length;
                    return (
                      <div
                        key={clip.id}
                        className="group overflow-hidden rounded-2xl border border-[#E6E3DA] bg-white shadow-2xs transition hover:border-[#141413]"
                      >
                        <div className="relative aspect-video bg-black">
                          <video
                            src={clip.url}
                            muted
                            loop
                            playsInline
                            onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                            onMouseLeave={(e) => e.currentTarget.pause()}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute left-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#FACC15]">
                            {clip.source === 'board' ? tx.fromBoard : tx.fromLibrary}
                          </span>
                          {clip.durationSec && (
                            <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[9.5px] text-white">
                              {clip.durationSec}s
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 p-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-bold text-[#141413]">
                              {clip.title}
                            </div>
                            <div className="truncate font-mono text-[9.5px] text-[#7A756A]">
                              {clip.modelName || 'Video'}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={sequence.length >= 8}
                            onClick={() => addClip(clip)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold transition ${
                              countInSeq > 0
                                ? 'bg-[#FEF9E7] text-[#9A6700] hover:bg-[#FEF08A]'
                                : 'bg-[#141413] text-[#FACC15] hover:bg-[#2A2A26]'
                            }`}
                          >
                            <Plus className="h-3 w-3" />
                            <span>
                              {countInSeq > 0 ? `${tx.addedClip} ×${countInSeq}` : tx.addClip}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
