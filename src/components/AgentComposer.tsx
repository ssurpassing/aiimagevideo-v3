'use client';

import { conversationOnly } from '@/lib/ai/conversation';
import { studioText } from '@/lib/i18n/ui-extra';

import { useModelPolicy } from '@/lib/studio/use-model-policy';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  ChevronDown,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Ratio,
  Search,
  Sparkles,
  Square,
  Star,
  X,
  Zap,
} from 'lucide-react';
import {
  MODEL_CATALOG,
  MODEL_COUNTS,
  normalizeMediaParams,
  getModelDefinition,
  type ModelDefinition,
} from '@/lib/ai/model-catalog';
import { useLocale } from '@/components/LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import {
  REFERENCE_ROLES,
  getSprint2Messages,
  type AttachedReference,
  type ReferenceRole,
  type WorkflowMode,
} from '@/lib/studio/sprint2-i18n';
import type { UserModelPrefs } from '@/lib/studio/user-prefs';

export type AgentMode = 'image' | 'video';

export type ComposerSelectedCard = {
  preview?: { url: string; open: () => void };
  cardId: string;
  tag: string;
  title: string;
};

export function AgentComposer({
  variant,
  value,
  onChange,
  onSubmit,
  originalPrompt, onChangeOriginal, submittingOriginal,
  onStop,
  isRunning,
  workflowMode,
  onChangeWorkflowMode,
  preferredModel,
  onChangeModel,
  userDefaultModels,
  onSetDefaultModel,
  preferredRatio,
  onChangeRatio,
  agentMode,
  onChangeAgentMode,
  attachedRefs,
  onChangeAttachmentRole,
  onRemoveAttachment,
  onUploadFiles,
  uploading,
  selectedCard,
  onClearSelectedCard,
}: {
  variant: 'hero' | 'dock' | 'sidebar';
  value: string;
  onChange: (val: string) => void;
  originalPrompt: boolean;
  onChangeOriginal: (enabled: boolean) => void;
  submittingOriginal: boolean;
  onSubmit: (overrideText?: string) => void;
  onStop: () => void;
  isRunning: boolean;
  workflowMode: WorkflowMode;
  onChangeWorkflowMode: (mode: WorkflowMode) => void;
  preferredModel: string;
  onChangeModel: (modelId: string) => void;
  userDefaultModels?: UserModelPrefs;
  onSetDefaultModel?: (mediaType: 'image' | 'video', modelId: string) => void;
  preferredRatio: string;
  onChangeRatio: (ratio: string) => void;
  agentMode: AgentMode;
  onChangeAgentMode: (mode: AgentMode) => void;
  attachedRefs: AttachedReference[];
  onChangeAttachmentRole: (url: string, role: ReferenceRole) => void;
  onRemoveAttachment: (url: string) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  uploading: boolean;
  selectedCard: ComposerSelectedCard | null;
  onClearSelectedCard: () => void;
}) {
  const { locale, t } = useLocale();
  const { paused, promoted } = useModelPolicy();
  const isZh = locale === 'zh';
  const ui = getExtraMessages(locale).studioUi;
  const s2 = getSprint2Messages(locale);
  const v3s = getV3ExtraI18n(locale).studioExtra;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modelPopoverRef = useRef<HTMLDivElement>(null);
  const ratioPopoverRef = useRef<HTMLDivElement>(null);

  const [modelOpen, setModelOpen] = useState(false);
  const [ratioOpen, setRatioOpen] = useState(false);
  const [modelTab, setModelTab] = useState<'featured' | 'image' | 'video'>('featured');
  const [modelQuery, setModelQuery] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const activeModel = getModelDefinition(preferredModel);
  const availableRatios = useMemo(
    () => activeModel.followsInputRatio && attachedRefs.length ? ['Auto']
      : ['Auto', ...activeModel.aspectRatios.filter(r => r !== 'auto')],
    [activeModel, attachedRefs.length]
  );

  // Auto-clamp aspect ratio whenever the active model does not support the currently chosen ratio
  useEffect(() => {
    if (
      preferredRatio !== 'Auto' &&
      !availableRatios.includes(preferredRatio)
    ) {
      onChangeRatio('Auto');
    }
  }, [availableRatios, preferredRatio, onChangeRatio]);

  const quoteOptions = {
    aspectRatio: preferredRatio === 'Auto' ? undefined : preferredRatio,
    referenceCount: new Set(attachedRefs.map(r => r.url)).size,
    usesFrames: attachedRefs.some(r => r.role === 'first_frame' || r.role === 'last_frame'),
  };
  const directCredits = normalizeMediaParams(activeModel.id, quoteOptions).credits;
  const chatTurn = !originalPrompt && !!value.trim() && conversationOnly(value);
  const requiresRefPhoto =
    !activeModel.supportsTextToMedia && attachedRefs.length === 0;
  const canSubmitUtilityNoPrompt =
    workflowMode === 'direct' &&
    activeModel.promptLimit === 0 &&
    attachedRefs.length > 0;
  const hasFrameRoleInImageMode =
    activeModel.mediaType !== 'video' &&
    attachedRefs.some((r) => r.role === 'first_frame' || r.role === 'last_frame');
  const modelIgnoresRefs =
    attachedRefs.length > 0 && !activeModel.supportsImageToMedia;

  // Auto-resize textarea smoothly with content
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const minH = variant === 'hero' ? 68 : 42;
    const maxH = variant === 'hero' ? 220 : variant === 'sidebar' ? 140 : 168;
    el.style.height = `${Math.min(maxH, Math.max(minH, el.scrollHeight))}px`;
  }, [value, variant]);

  // Close popovers on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (modelPopoverRef.current && !modelPopoverRef.current.contains(target)) {
        setModelOpen(false);
      }
      if (ratioPopoverRef.current && !ratioPopoverRef.current.contains(target)) {
        setRatioOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filteredModels = useMemo(() => {
    const q = modelQuery.trim().toLowerCase();
    let list: ModelDefinition[] = MODEL_CATALOG;
    if (q) {
      list = MODEL_CATALOG.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.vendor.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          m.bestFor.toLowerCase().includes(q) ||
          m.bestForZh.toLowerCase().includes(q)
      );
    } else if (modelTab === 'featured') {
      list = MODEL_CATALOG.filter((m) => m.featured);
    } else {
      list = MODEL_CATALOG.filter((m) => m.mediaType === modelTab);
    }
    if(!q && modelTab==='featured') list=MODEL_CATALOG.filter(m=>m.featured||promoted.includes(m.id));
    return list.filter(m=>!paused.includes(m.id)).sort((a,b)=>Number(promoted.includes(b.id))-Number(promoted.includes(a.id)));
  }, [modelTab, modelQuery, paused, promoted]);
  useEffect(()=>{
    if(!paused.includes(preferredModel)) return;
    const replacement=MODEL_CATALOG.find(m=>m.mediaType===activeModel.mediaType && m.supportsTextToMedia && m.defaultCredits<110 && !paused.includes(m.id));
    if(replacement) onChangeModel(replacement.id);
  },[paused,preferredModel,onChangeModel,activeModel.mediaType]);

  const handleModeSelect = (nextMode: AgentMode) => {
    onChangeAgentMode(nextMode);
    if (nextMode === 'video' && activeModel.mediaType !== 'video') {
      const targetVid = userDefaultModels?.videoModel || 'veo-3-1';
      onChangeModel(targetVid);
      if (preferredRatio === 'Auto' || preferredRatio === '4:5') {
        onChangeRatio('16:9');
      }
    } else if (nextMode === 'image' && activeModel.mediaType === 'video') {
      const targetImg = userDefaultModels?.imageModel || 'nano-banana-3';
      onChangeModel(targetImg);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgFiles = items
      .filter((it) => it.type.startsWith('image/'))
      .map((it) => it.getAsFile())
      .filter((f): f is File => Boolean(f));
    if (imgFiles.length > 0) {
      e.preventDefault();
      onUploadFiles(imgFiles);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length > 0) {
      onUploadFiles(files);
    }
  };

  const quickTemplates = [
    {
      label: ui.tplHero,
      action: () => {
        handleModeSelect('image');
        onChange(
          isZh
            ? '帮我先看下最近热门趋势，再为我的【产品名称】策划 3 套高点击率电商主图与卖点信息图方案。'
            : 'Check current visual trends and plan 3 high-converting e-commerce hero & spec infographic concepts for [your product].'
        );
        textareaRef.current?.focus();
      },
    },
    {
      label: ui.tplVideo,
      action: () => {
        handleModeSelect('video');
        onChange(
          isZh
            ? '为我的【产品名称】策划 3 套高性价比商业广告视频分镜（Veo 3.1 Lite / Gemini Omni 1.2 / Seedance 1.0），包含镜头运动与原生声效设计。'
            : 'Direct 3 high-value commercial video concepts (Veo 3.1 Lite, Gemini Omni 1.2 Flash, Seedance 1.0) for [your product], including camera choreography and foley sound.'
        );
        textareaRef.current?.focus();
      },
    },
    {
      label: ui.tplCompetitor,
      action: () => {
        handleModeSelect('image');
        onChange(
          isZh
            ? '帮我读取并拆解这个竞品网址的视觉卖点，然后给我策划 3 套更有转化力的差异化方案：https://'
            : 'Analyze this competitor page’s visual positioning and design 3 differentiated concepts that convert better: https://'
        );
        textareaRef.current?.focus();
      },
    },
  ];

  const isSidebar = variant === 'sidebar';
  const popoverPositionClass =
    variant === 'hero' ? 'top-full mt-2' : 'bottom-full mb-2';

  const modes: Array<{
    id: AgentMode;
    icon: typeof ImageIcon;
    label: string;
  }> = [
    { id: 'image', icon: ImageIcon, label: ui.imageMode },
    { id: 'video', icon: Film, label: ui.videoMode },
  ];

  const placeholderText = selectedCard
    ? t.studio.placeholderSelected
    : workflowMode === 'direct'
      ? agentMode === 'video'
        ? s2.directPlaceholderVideo
        : s2.directPlaceholderImage
      : agentMode === 'video'
        ? ui.placeholderVideo
        : t.studio.placeholderDefault;

  return (
    <div className="w-full">
      {/* Hero Dual-Mode Switcher: Direct Generate vs AI Creative Plan */}
      {!isSidebar && (
        <div className="mb-3 flex flex-col gap-2 px-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-1">
          <div className="grid w-full grid-cols-2 items-center gap-1 rounded-2xl border border-[#E2DFD5] bg-white p-1 shadow-2xs sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => onChangeWorkflowMode('direct')}
              className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-xs font-bold transition sm:min-h-0 sm:px-3.5 ${
                workflowMode === 'direct'
                  ? 'bg-[#141413] text-[#FACC15] shadow-2xs'
                  : 'text-[#5C584F] hover:bg-[#FAF9F5] hover:text-[#141413]'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{s2.workflowDirect}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWorkflowMode('plan')}
              className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-xs font-bold transition sm:min-h-0 sm:px-3.5 ${
                workflowMode === 'plan'
                  ? 'bg-[#141413] text-[#FACC15] shadow-2xs'
                  : 'text-[#5C584F] hover:bg-[#FAF9F5] hover:text-[#141413]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{s2.workflowPlan}</span>
            </button>
          </div>
          <span className="hidden text-[11.5px] font-medium text-[#7A756A] sm:inline">
            {!originalPrompt && (workflowMode === 'direct' ? s2.workflowDirectHint : s2.workflowPlanHint)}
          </span>
        </div>
      )}

      {/* Context Pills Row (Selected Board Card + Attached References with Role Selector) */}
      {(selectedCard || attachedRefs.length > 0) && (
        <div className="mb-2.5 space-y-1.5 px-1">
          <div className="flex flex-wrap items-center gap-2">
            {selectedCard && (
              <span className="inline-flex max-w-full items-center gap-2 rounded-xl bg-[#141413] p-1 text-xs font-semibold text-[#FACC15] shadow-xs">
                {selectedCard.preview ? (
                  <button type="button" onClick={selectedCard.preview.open}
                    aria-label={studioText(locale, 'fullscreen')} className="shrink-0">
                    <img src={selectedCard.preview.url} alt="" className="size-10 rounded-lg object-cover" />
                  </button>
                ) : <Sparkles className="ml-2 size-4 shrink-0" />}
                <span className="truncate">
                  {ui.refiningCard} {selectedCard.tag} · {selectedCard.title}
                </span>
                <button
                  type="button"
                  onClick={onClearSelectedCard}
                  aria-label={studioText(locale, 'clearSelection')}
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/20"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {attachedRefs.map((refItem, idx) => (
              <div
                key={refItem.url}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCD2] bg-white py-1 pl-1.5 pr-2 text-[11px] font-medium text-[#141413] shadow-2xs"
              >
                <img
                  src={refItem.url}
                  alt={`Ref ${idx + 1}`}
                  className="h-6 w-6 rounded-lg border border-[#EFECE4] object-cover"
                />
                <select
                  value={refItem.role}
                  onChange={(e) =>
                    onChangeAttachmentRole(refItem.url, e.target.value as ReferenceRole)
                  }
                  aria-label={`Reference ${idx + 1} purpose`}
                  className="rounded-md bg-[#FAF9F5] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#141413] focus:outline-none"
                >
                  {REFERENCE_ROLES.map((roleKey) => (
                    <option key={roleKey} value={roleKey}>
                      {s2.refRoles[roleKey]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(refItem.url)}
                  className="text-[#7A756A] hover:text-[#141413]"
                  aria-label="Remove reference"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          {(hasFrameRoleInImageMode || modelIgnoresRefs) && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10.5px] font-medium text-amber-800">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {modelIgnoresRefs ? s2.refNoI2mHint : s2.refVideoOnlyHint}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Compact Mode Strip above composer in Sidebar mode so bottom bar stays super clean */}
      {isSidebar && (
        <div className="studio-chat-modes mb-2 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex w-full min-w-0 items-stretch gap-1.5 lg:w-auto lg:items-center">
            <div className="inline-flex min-w-0 flex-1 items-stretch rounded-xl lg:flex-none lg:items-center border border-[#E7E4DC] bg-[#FAF9F5] p-0.5">
              <button
                type="button"
                onClick={() => onChangeWorkflowMode('direct')}
                className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg px-1 text-[11px] leading-tight lg:min-h-6 lg:flex-none lg:px-2 lg:text-[10px] font-bold transition ${
                  workflowMode === 'direct'
                    ? 'bg-[#141413] text-[#FACC15] shadow-2xs'
                    : 'text-[#5C584F] hover:text-[#141413]'
                }`}
              >
                <Zap className="hidden h-2.5 w-2.5 sm:block" />
                <span>{s2.workflowDirect}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeWorkflowMode('plan')}
                className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg px-1 text-[11px] leading-tight lg:min-h-6 lg:flex-none lg:px-2 lg:text-[10px] font-bold transition ${
                  workflowMode === 'plan'
                    ? 'bg-[#141413] text-[#FACC15] shadow-2xs'
                    : 'text-[#5C584F] hover:text-[#141413]'
                }`}
              >
                <Sparkles className="hidden h-2.5 w-2.5 sm:block" />
                <span>{s2.workflowPlan}</span>
              </button>
            </div>
            <div className="inline-flex items-center rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] p-0.5">
              {modes.map((m) => {
                const Icon = m.icon;
                const active = agentMode === m.id;
                return (
                  <button
                    key={m.id}
                    title={m.label}
                    aria-pressed={active}
                    type="button"
                    onClick={() => handleModeSelect(m.id)}
                    className={`inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg px-2 lg:min-w-0 text-[11px] lg:h-6 lg:text-[10px] font-semibold transition ${
                      active
                        ? 'bg-[#141413] text-[#FACC15] shadow-2xs'
                        : 'text-[#5C584F] hover:text-[#141413]'
                    }`}
                  >
                    <Icon className="h-4 w-4 sm:h-2.5 sm:w-2.5" />
                    <span className="max-sm:sr-only">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <span className="hidden font-mono text-[9.5px] text-[#9A9486] xl:inline">
            {ui.dropHint}
          </span>
        </div>
      )}

      {workflowMode === 'direct' && (
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <label className="inline-flex min-h-7 cursor-pointer items-center gap-2 text-xs font-semibold text-[#37342D]">
            <input type="checkbox" className="size-4 accent-[#141413]" checked={originalPrompt}
              disabled={isRunning || submittingOriginal} onChange={e => onChangeOriginal(e.target.checked)} />
            {studioText(locale, 'originalPrompt')}
          </label>
          {originalPrompt && <span className="text-xs text-[#665B40]">{studioText(locale, 'originalHint')}</span>}
        </div>
      )}

      {/* Main Two-Tier Tactile Studio Composer */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative transition-all ${
          variant === 'hero'
            ? 'rounded-[26px] border-[1.5px] bg-white shadow-[0_24px_60px_-28px_rgba(20,20,19,0.22)]'
            : isSidebar
              ? 'rounded-2xl border bg-white shadow-xs'
              : 'rounded-[22px] border bg-white/98 shadow-[0_18px_48px_-18px_rgba(20,20,19,0.20)] backdrop-blur-md'
        } ${
          isDragging
            ? 'border-dashed border-[#CA8A04] bg-[#FEFCE8] ring-4 ring-[#FACC15]/25'
            : 'border-[#D8D4C8] focus-within:border-[#141413] focus-within:ring-4 focus-within:ring-[#141413]/[0.06]'
        }`}
      >
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-[24px] bg-[#FEFCE8]/92 text-xs font-bold text-[#9A6700]">
            <ImagePlus className="mr-2 h-4 w-4" />
            {ui.dropOverlay}
          </div>
        )}

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            if (e.target.files?.length) onUploadFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        {/* Image-Required Model Callout (Grok Video 1.5, Recraft Remove BG, Topaz 4K Upscale) */}
        {requiresRefPhoto && (
          <div className="mx-3.5 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#CA8A04] bg-[#FEFCE8] px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#7A5908]">
              <ImagePlus className="h-4 w-4 shrink-0 text-[#CA8A04]" />
              <span>
                <strong>{activeModel.name}</strong> {studioText(locale, 'needRef')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-3 py-1.5 text-[11px] font-bold text-[#FACC15] hover:bg-[#2A2A26] disabled:opacity-50"
            >
              <ImagePlus className="h-3 w-3" />
              {studioText(locale, 'upload')}
            </button>
          </div>
        )}

        {/* Tier 1: Spacious Full-Width Auto-Growing Textarea */}
        <div
          className={
            variant === 'hero'
              ? 'px-4 pt-3.5 pb-2 sm:px-5 sm:pt-4'
              : isSidebar
                ? 'px-3.5 pt-2.5 pb-1'
                : 'px-4 pt-3 pb-1.5'
          }
        >
          <textarea
            ref={textareaRef}
            rows={variant === 'hero' ? 2 : 1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (!originalPrompt && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (
                  !isRunning &&
                  (!requiresRefPhoto || !!value.trim()) &&
                  (value.trim() || canSubmitUtilityNoPrompt)
                ) {
                  onSubmit(
                    value.trim()
                      ? undefined
                      : activeModel.id === 'recraft/remove-background'
                        ? 'Remove background cleanly with transparent PNG alpha'
                        : activeModel.id === 'topaz/image-upscale'
                          ? 'Upscale image with crisp natural detail'
                          : 'Animate this reference image smoothly with natural cinematic motion'
                  );
                }
              }
            }}
            placeholder={
              canSubmitUtilityNoPrompt
                ? activeModel.name + ' · ' + studioText(locale, 'ready')
                : originalPrompt ? studioText(locale, 'originalPlaceholder')
                : isSidebar
                  ? selectedCard
                    ? `${ui.refiningCard} ${selectedCard.title}`
                    : ui.placeholderSidebar
                  : placeholderText
            }
            className={`w-full resize-none bg-transparent text-[#141413] placeholder:text-[#8E897E] focus:outline-none ${
              variant === 'hero'
                ? 'min-h-[74px] text-base leading-normal sm:text-[15px] sm:leading-relaxed sm:min-h-[68px]'
                : isSidebar
                  ? 'min-h-[42px] max-h-[max(42px,calc(var(--studio-height,100dvh)*0.15))] text-base leading-relaxed lg:max-h-none lg:text-[13px]'
                  : 'min-h-[44px] text-base leading-relaxed sm:text-sm'
            }`}
          />
        </div>

        {/* Tier 2: Crisp Studio Control Bar (Mobile: 3 clean rows — Modality+Attach+Ratio / Full-width Model / Full-width CTA; Desktop: single bar) */}
        <div
          className={`flex gap-2 border-t border-[#F1EFE8] ${
            variant === 'hero'
              ? 'flex-col px-2.5 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-1.5 sm:px-4 sm:py-2.5'
              : isSidebar
                ? 'flex-wrap items-center justify-between gap-1.5 px-2.5 py-2'
                : 'flex-col px-3 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-1.5 sm:py-2'
          }`}
        >
          {/* Left Controls: Attach + Mode Pills + Searchable Model Picker + Ratio */}
          <div className={`studio-chat-options flex flex-wrap items-center gap-2 sm:gap-1.5 ${variant === 'hero' ? 'w-full sm:w-auto' : 'min-w-0 flex-1 max-lg:basis-full lg:flex-initial'}`}>
            {/* Row 1 on mobile Hero: Modality + Attach + Ratio neatly aligned; flattened via sm:contents on desktop */}
            <div className={variant === 'hero' ? 'flex w-full flex-wrap items-center justify-between gap-1.5 sm:contents' : 'contents'}>
              <div className="flex items-center gap-1.5">
                {/* Attach Reference Photo */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  title={studioText(locale, 'attach')}
                  className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] text-[11.5px] font-semibold text-[#3D3A33] transition hover:border-[#141413] hover:bg-white hover:text-[#141413] disabled:opacity-50 sm:h-8 ${
                    isSidebar ? 'w-9 px-0 sm:w-8' : 'px-2.5'
                  }`}
                >
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#CA8A04]" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5 text-[#5C584F]" />
                  )}
                  {!isSidebar && (
                    <span className="hidden sm:inline">{ui.refBtn}</span>
                  )}
                </button>

                {/* Agent Mode Segmented Control (inline in hero/dock; top micro-strip in sidebar) */}
                {!isSidebar && (
                  <div className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] p-0.5 sm:h-8">
                    {modes.map((m) => {
                      const Icon = m.icon;
                      const active = agentMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleModeSelect(m.id)}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition sm:h-7 sm:px-2 ${
                            active
                              ? 'bg-[#141413] text-[#FACC15] shadow-2xs'
                              : 'text-[#5C584F] hover:text-[#141413]'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Dynamic Model-Constrained Aspect Ratio Selector Pill (placed right on mobile Row 1, order-last on desktop/sidebar) */}
              <div
                ref={ratioPopoverRef}
                className={`relative shrink-0 ${variant === 'hero' ? 'sm:order-last' : 'order-last'}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setRatioOpen((v) => !v);
                    setModelOpen(false);
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-2.5 font-mono text-[11px] font-semibold text-[#4E4A42] transition hover:border-[#141413] hover:bg-white hover:text-[#141413] sm:h-8 sm:px-2"
                >
                  <Ratio className="h-3 w-3 text-[#7A756A]" />
                  <span>{preferredRatio}</span>
                  <ChevronDown className="h-3 w-3 text-[#7A756A]" />
                </button>

                {ratioOpen && (
                  <div
                    className={`absolute right-0 bottom-full z-50 mb-2 max-h-[42dvh] overflow-y-auto w-36 rounded-2xl border border-[#DFDCD2] bg-white p-1.5 shadow-xl sm:left-0 sm:right-auto ${
                      variant === 'hero' ? 'sm:bottom-auto sm:top-full sm:mt-2 sm:mb-0' : 'sm:bottom-full sm:mb-2'
                    }`}
                  >
                    {availableRatios.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          onChangeRatio(r);
                          setRatioOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 font-mono text-xs font-semibold sm:py-1.5 ${
                          preferredRatio === r
                            ? 'bg-[#141413] text-[#FACC15]'
                            : 'text-[#3D3A33] hover:bg-[#FAF9F5]'
                        }`}
                      >
                        <span>{r}</span>
                        {preferredRatio === r && <Check className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Searchable Dynamic Model Studio Popover Picker (Full-width row on mobile Hero; Bottom Sheet when opened) */}
            <div ref={modelPopoverRef} className={`relative ${variant === 'hero' ? 'w-full sm:w-auto' : 'min-w-0 flex-1 lg:min-w-[130px] lg:flex-initial'}`}>
              <button
                type="button"
                onClick={() => {
                  setModelOpen((v) => !v);
                  setRatioOpen(false);
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-3 text-xs font-semibold text-[#141413] transition hover:border-[#141413] hover:bg-white sm:h-8 sm:px-2.5 sm:text-[11px] ${
                  isSidebar ? 'w-full justify-between lg:w-auto lg:max-w-[175px]' : 'w-full justify-between sm:w-auto sm:max-w-[220px]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {activeModel.mediaType === 'video' ? (
                    <Film className="h-3.5 w-3.5 shrink-0 text-[#CA8A04]" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#CA8A04]" />
                  )}
                  <span className="truncate">{activeModel.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {!isSidebar && (
                    <span className="shrink-0 rounded bg-[#FEF9E7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#9A6700] sm:px-1 sm:text-[9.5px]">
                      {directCredits}cr
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7A756A] sm:h-3 sm:w-3" />
                </span>
              </button>

              {modelOpen && (
                <>
                  <div
                    onClick={() => setModelOpen(false)}
                    className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] sm:hidden"
                  />
                  <div
                    className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[min(78dvh,var(--studio-height,100dvh))] overscroll-contain flex-col overflow-hidden rounded-t-3xl border-t border-[#DFDCD2] bg-white pb-safe shadow-2xl sm:absolute sm:inset-auto sm:left-0 sm:block sm:max-h-none sm:rounded-2xl sm:border sm:pb-0 ${
                      isSidebar ? 'sm:w-[320px] sm:-left-9' : 'sm:w-[410px]'
                    } ${variant === 'hero' ? 'sm:top-full sm:mt-2' : 'sm:bottom-full sm:mb-2'}`}
                  >
                    <div className="flex items-center justify-between border-b border-[#EFECE4] bg-[#FAF9F5] px-4 py-2.5 sm:hidden">
                      <span className="text-xs font-bold text-[#141413]">{activeModel.name}</span>
                      <button
                        type="button"
                        onClick={() => setModelOpen(false)}
                        className="rounded-lg p-1 text-[#7A756A] hover:bg-[#EFECE4]"
                        aria-label="Close model picker"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  {/* Search + Dynamic Category Tabs */}
                  <div className="border-b border-[#EFECE4] bg-[#FAF9F5] p-2.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E897E]" />
                      <input
                        autoFocus={typeof window !== 'undefined' && window.matchMedia('(pointer: fine) and (min-width: 1024px)').matches}
                        value={modelQuery}
                        onChange={(e) => setModelQuery(e.target.value)}
                        placeholder={ui.searchModels}
                        className="w-full rounded-xl border border-[#E2DFD5] bg-white py-1.5 pl-8 pr-3 text-base lg:text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                    <div className="mt-2 flex gap-1">
                      {[
                        { id: 'featured' as const, label: ui.tabFeatured },
                        {
                          id: 'image' as const,
                          label: `${ui.imageMode} (${MODEL_COUNTS.image})`,
                        },
                        {
                          id: 'video' as const,
                          label: `${ui.videoMode} (${MODEL_COUNTS.video})`,
                        },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setModelTab(tab.id);
                            setModelQuery('');
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            modelTab === tab.id && !modelQuery
                              ? 'bg-[#141413] text-[#FACC15]'
                              : 'text-[#5C584F] hover:bg-white hover:text-[#141413]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    {userDefaultModels && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white px-2.5 py-1 text-[10px] text-[#666259] border border-[#EFECE4]">
                        <span>
                          <Star className="mr-1 inline h-2.5 w-2.5 fill-[#CA8A04] text-[#CA8A04]" />
                          {v3s.defaultImg}{' '}
                          <strong className="text-[#141413]">
                            {getModelDefinition(userDefaultModels.imageModel).name}
                          </strong>
                        </span>
                        <span>
                          {v3s.defaultVid}{' '}
                          <strong className="text-[#141413]">
                            {getModelDefinition(userDefaultModels.videoModel).name}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Scrollable Model Cards */}
                  <div className="min-h-0 flex-1 overflow-y-auto p-1.5 sm:max-h-72">
                    {filteredModels.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#8E897E]">
                        {ui.noModels}
                      </div>
                    ) : (
                      filteredModels.map((m) => {
                        const selected = m.id === activeModel.id;
                        const isUserDefault =
                          (m.mediaType === 'image' &&
                            userDefaultModels?.imageModel === m.id) ||
                          (m.mediaType === 'video' &&
                            userDefaultModels?.videoModel === m.id);
                        const displayTags = isZh ? m.tagsZh || m.tags : m.tags;
                        return (
                          <div
                            key={m.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              onChangeModel(m.id);
                              if (m.mediaType === 'video' && agentMode === 'image') {
                                onChangeAgentMode('video');
                              } else if (m.mediaType === 'image' && agentMode === 'video') {
                                onChangeAgentMode('image');
                              }
                              if (
                                preferredRatio !== 'Auto' &&
                                !m.aspectRatios.includes(preferredRatio)
                              ) {
                                onChangeRatio('Auto');
                              }
                              setModelOpen(false);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onChangeModel(m.id);
                                setModelOpen(false);
                              }
                            }}
                            className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                              selected
                                ? 'bg-[#141413] text-white'
                                : 'hover:bg-[#FAF9F5] text-[#141413]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {m.mediaType === 'video' ? (
                                  <Film
                                    className={`h-3 w-3 shrink-0 ${
                                      selected ? 'text-[#FACC15]' : 'text-[#CA8A04]'
                                    }`}
                                  />
                                ) : (
                                  <ImageIcon
                                    className={`h-3 w-3 shrink-0 ${
                                      selected ? 'text-[#FACC15]' : 'text-[#7A756A]'
                                    }`}
                                  />
                                )}
                                <span className="text-xs font-bold">{m.name}</span>
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] ${
                                    selected
                                      ? 'bg-white/15 text-white/85'
                                      : 'bg-[#F2EFE8] text-[#666259]'
                                  }`}
                                >
                                  {m.vendor}
                                </span>
                                {isUserDefault && (
                                  <span
                                    className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                      selected
                                        ? 'bg-[#FACC15] text-[#141413]'
                                        : 'bg-[#141413] text-[#FACC15]'
                                    }`}
                                  >
                                    <Star className="h-2.5 w-2.5 fill-current" />
                                    {v3s.isDefault}
                                  </span>
                                )}
                                {m.badge && !isUserDefault && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                                      selected
                                        ? 'bg-[#FACC15] text-[#141413]'
                                        : 'bg-[#FEF9E7] text-[#9A6700]'
                                    }`}
                                  >
                                    {m.badge}
                                  </span>
                                )}
                              </div>
                              <p
                                className={`mt-0.5 line-clamp-1 text-[10.5px] ${
                                  selected ? 'text-white/75' : 'text-[#666259]'
                                }`}
                              >
                                {isZh ? m.bestForZh : m.bestFor}
                              </p>
                              {displayTags && displayTags.length > 0 && (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {displayTags.slice(0, 3).map((tag) => (
                                    <span
                                      key={tag}
                                      className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                                        selected
                                          ? 'bg-white/10 text-white/80'
                                          : 'bg-[#F5F3ED] text-[#6E6A60]'
                                      }`}
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
                              <div className="flex items-center gap-1 font-mono text-[11px] font-bold">
                                <span className={selected ? 'text-[#FACC15]' : 'text-[#9A6700]'}>
                                  {normalizeMediaParams(m.id, quoteOptions).credits}cr
                                </span>
                                {selected && <Check className="h-3.5 w-3.5 text-[#FACC15]" />}
                              </div>
                              {onSetDefaultModel && !isUserDefault && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSetDefaultModel(m.mediaType, m.id);
                                    onChangeModel(m.id);
                                    if (m.mediaType === 'video' && agentMode === 'image') {
                                      onChangeAgentMode('video');
                                    } else if (m.mediaType === 'image' && agentMode === 'video') {
                                      onChangeAgentMode('image');
                                    }
                                  }}
                                  className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold transition ${
                                    selected
                                      ? 'bg-white/15 text-white/90 hover:bg-white/25'
                                      : 'border border-[#E2DFD5] bg-white text-[#666259] hover:border-[#141413] hover:text-[#141413]'
                                  }`}
                                >
                                  <Star className="h-2.5 w-2.5" />
                                  {v3s.setDefault}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Controls: Keyboard Hint + Submit / Stop Button */}
          <div className={`flex shrink-0 items-center gap-2.5 ${variant === 'hero' ? 'w-full sm:w-auto' : 'max-lg:w-full max-lg:[&>button]:w-full'}`}>
            {!isSidebar && (
              <span className="hidden font-mono text-[10px] text-[#9A9486] xl:inline">
                {ui.sendHint}
              </span>
            )}

            {isRunning ? (
              <button
                type="button"
                onClick={onStop}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 ${
                  variant === 'hero' ? 'h-10 w-full sm:h-8 sm:w-auto' : 'h-9 sm:h-8'
                }`}
              >
                <Square className="h-3 w-3 fill-current" />
                <span>{ui.stopBtn}</span>
              </button>
            ) : workflowMode === 'direct' && requiresRefPhoto && (originalPrompt || !value.trim()) ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#CA8A04] bg-[#FEFCE8] px-3.5 text-xs font-bold text-[#9A6700] transition hover:bg-[#FEF08A] ${
                  variant === 'hero' ? 'h-10 w-full sm:h-8 sm:w-auto' : 'h-9 sm:h-8'
                }`}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{v3s.uploadRefFirst}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onSubmit(
                    value.trim()
                      ? undefined
                      : activeModel.id === 'recraft/remove-background'
                        ? 'Remove background cleanly with transparent PNG alpha'
                        : activeModel.id === 'topaz/image-upscale'
                          ? 'Upscale image with crisp natural detail'
                          : 'Animate this reference image smoothly with natural cinematic motion'
                  )
                }
                disabled={(!value.trim() && !canSubmitUtilityNoPrompt) || (originalPrompt && (uploading || submittingOriginal))}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#141413] text-xs font-bold text-white transition hover:bg-[#2A2A26] disabled:opacity-35 ${
                  variant === 'hero'
                    ? 'h-11 w-full px-4 sm:h-8 sm:w-auto'
                    : isSidebar
                      ? 'h-9 px-3 sm:h-8'
                      : 'h-11 w-full px-4 sm:h-8 sm:w-auto'
                }`}
              >
                {workflowMode === 'direct' && !chatTurn && !requiresRefPhoto ? (
                  <Zap className="h-3.5 w-3.5 text-[#FACC15]" />
                ) : (
                  <ArrowUp className="h-3.5 w-3.5 text-[#FACC15]" />
                )}
                <span>
                  {workflowMode === 'direct' && !chatTurn && !requiresRefPhoto
                    ? `${activeModel.mediaType === 'video' ? s2.directSubmitVideo : s2.directSubmitImage} · ${directCredits} ${ui.crUnit}`
                    : isSidebar || chatTurn || requiresRefPhoto
                      ? ui.sendBtn
                      : variant === 'dock'
                        ? t.studio.runBtn
                        : t.studio.directBtn}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Prompt Helper Pills (only in Hero state when empty — horizontal swipe on mobile, centered wrap on desktop) */}
      {variant === 'hero' && !originalPrompt && !value.trim() && (
        <div className="no-scrollbar -mx-4 mt-3 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 sm:pb-0">
          {quickTemplates.map((qt) => (
            <button
              key={qt.label}
              type="button"
              onClick={qt.action}
              className="inline-flex min-h-[36px] shrink-0 whitespace-nowrap items-center rounded-full border border-[#E2DFD5] bg-white/90 px-3.5 py-1.5 text-[11.5px] font-semibold text-[#4E4A42] transition hover:border-[#141413] hover:bg-white hover:text-[#141413]"
            >
              {qt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
