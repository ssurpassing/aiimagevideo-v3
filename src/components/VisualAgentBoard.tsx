'use client';

import { BoardPreview } from './BoardPreview';
import { PlaybookImage } from '@/components/PlaybookImage';
import { isContentFilterError, isPersonReferenceLimit } from '@/lib/ai/creative-review';
import { conversationOnly } from '@/lib/ai/conversation';
import { opsText } from '@/lib/i18n/ui-extra';
import { track } from './UsageEvents';
import { studioText } from '@/lib/i18n/ui-extra';

import { CardPoller, type CardRenderState } from './CardPoller';
import {
  type ConvertVideoDraft, type ServerBoardTask,
  readActiveTabSessionId, writeActiveTabSessionId,
  readBoardSnapshots, writeBoardSnapshot, deleteBoardSnapshot,
  readEmptyDraft, writeEmptyDraft,
} from '@/lib/studio/board-drafts';
import { useModelPolicy } from '@/lib/studio/use-model-policy';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import {
  Sparkles,
  Plus,
  BookOpen,
  Wand2,
  Loader2,
  Copy,
  Check,
  Download,
  ExternalLink,
  AlertTriangle,
  X,
  CheckCircle2,
  SlidersHorizontal,
  FolderKanban,
  Trash2,
  Layers,
  Target,
  Maximize2,
  RefreshCw,
  Film,
  Globe,
  MessageSquare,
  Image as ImageIcon,
  ImagePlus,
  Palette,
  ArrowRight,
  ArrowDown,
  ChevronDown,
  FileText,
  GitCompareArrows,
  History,
  Scissors,
  Zap,
} from 'lucide-react';
import {
  MODEL_CATALOG,
  getAllowedDurationsForModel,
  getModelDefinition,
  isLegacyModelAlias,
  normalizeMediaParams,
  MAX_REFERENCES,
} from '@/lib/ai/model-catalog';
import type { NavUserSummary } from './TopNav';
import { useLocale } from './LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n, type V3ExtraI18n } from '@/lib/i18n/v3-i18n';
import { AgentComposer, type AgentMode } from './AgentComposer';
import { SimpleMarkdown } from './SimpleMarkdown';
import { VersionCompareModal } from './VersionCompareModal';
import { VideoStitchModal, type StitchableClip } from './VideoStitchModal';
import {
  REFERENCE_ROLES,
  getSprint2Messages,
  type AttachedReference,
  type CardVersion,
  type ReferenceRole,
  type WorkflowMode,
} from '@/lib/studio/sprint2-i18n';
import {
  DEFAULT_USER_MODEL_PREFS,
  readUserModelPrefs,
  writeUserModelPrefs,
  type UserModelPrefs,
} from '@/lib/studio/user-prefs';

export type PlaybookCardData = {
  id: string;
  slug: string;
  title: string;
  titleZh: string;
  summary: string;
  vertical: string;
  mediaType?: 'image' | 'video';
  modelFamily?: string;
  qualityScore: number;
  aspectRatio: string;
  previewImageUrl: string;
  referenceImageUrl?: string;
  techniquesJson: string[];
};

export type BoardConceptCard = {
  cardId: string;
  tag: string;
  title: string;
  rationale: string;
  mediaType?: 'image' | 'video';
  model: string;
  aspectRatio: string;
  resolution: string;
  durationSec?: number;
  prompt: string;
  estimatedCredits?: number;
};

export type VisualBoardPayload = {
  promptOnly?: boolean;
  boardTitle: string;
  vertical: string;
  strategyBrief: {
    executiveSummary: string;
    whyItWorks: string;
    targetAudience: string;
    visualFormula: {
      subject: string;
      composition: string;
      lighting: string;
      typography?: string;
    };
    paletteHex: string[];
    requiredInputs: string[];
    pitfalls: string[];
  };
  conceptCards: BoardConceptCard[];
  updatedAt?: string;
};

type WebCitation = {
  title: string;
  link: string;
  snippet: string;
};

type WebInspirationImage = {
  title: string;
  imageUrl: string;
  source?: string;
  link?: string;
};

type SessionSummary = {
  id: string;
  title: string;
  vertical: string;
  updatedAt: string;
};

type CanvasTab = 'concepts' | 'strategy' | 'references';

function resolveInitialPlaybookPreset(pb?: PlaybookCardData | null): {
  agentMode: AgentMode;
  preferredModel: string;
  preferredRatio: string;
} {
  if (!pb) {
    return {
      agentMode: 'image',
      preferredModel: 'nano-banana-3',
      preferredRatio: 'Auto',
    };
  }
  const familyDef = pb.modelFamily
    ? MODEL_CATALOG.find((m) => m.id === pb.modelFamily)
    : undefined;
  const isVideo = pb.mediaType === 'video' || familyDef?.mediaType === 'video';
  if (isVideo) {
    return {
      agentMode: 'video',
      preferredModel:
        familyDef && familyDef.mediaType === 'video' ? familyDef.id : 'veo-3-1',
      preferredRatio: pb.aspectRatio || '16:9',
    };
  }
  return {
    agentMode: 'image',
    preferredModel:
      familyDef && familyDef.mediaType === 'image' ? familyDef.id : 'nano-banana-3',
    preferredRatio: pb.aspectRatio || 'Auto',
  };
}

function resolveCardResolution(
  modelDef: ReturnType<typeof getModelDefinition>,
  overrideRes?: string,
  cardRes?: string
): string {
  if (overrideRes && modelDef.resolutions.includes(overrideRes)) return overrideRes;
  if (cardRes && modelDef.resolutions.includes(cardRes)) return cardRes;
  return modelDef.defaultResolution;
}

function resolveCardDuration(
  modelDef: ReturnType<typeof getModelDefinition>,
  overrideDur?: number,
  cardDur?: number
): number | undefined {
  if (modelDef.mediaType !== 'video') return undefined;
  const validDurations = modelDef.durations;
  if (overrideDur && (!validDurations || validDurations.includes(overrideDur))) {
    return overrideDur;
  }
  if (cardDur && (!validDurations || validDurations.includes(cardDur))) {
    return cardDur;
  }
  return modelDef.defaultDurationSec;
}

function formatFriendlyRenderError(
  rawError: string | undefined,
  errs: V3ExtraI18n['studioExtra']['errors']
): { title: string; advice: string; technical: string } {
  const technical = (rawError || '').trim();
  const lower = technical.toLowerCase();
  if (isContentFilterError(technical)) {
    return { title: errs.safetyTitle, advice: errs.safetyAdvice, technical };
  }

  if (
    lower.includes('internal error') ||
    lower.includes('try again later') ||
    lower.includes('500') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('overload') ||
    lower.includes('busy')
  ) {
    return { title: errs.busyTitle, advice: errs.busyAdvice, technical };
  }

  if (isPersonReferenceLimit(technical)) {
    return { title: errs.personTitle, advice: errs.personAdvice, technical };
  }

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('aborted')) {
    return { title: errs.timeoutTitle, advice: errs.timeoutAdvice, technical };
  }

  if (
    lower.includes('reference') ||
    lower.includes('requires') ||
    lower.includes('image_input') ||
    lower.includes('image url')
  ) {
    return { title: errs.refTitle, advice: errs.refAdvice, technical };
  }

  return { title: errs.genericTitle, advice: errs.genericAdvice, technical };
}

function getFallbackModelsForCard(
  currentModelId: string,
  mediaType: 'image' | 'video',
  hasRefs: boolean
) {
  const candidates =
    mediaType === 'video'
      ? [
          'bytedance/seedance-v1-pro-fast',
          'veo-3-1',
          'google/gemini-omni-flash-1-2',
          'pixverse-v6-max/text-to-video',
        ]
      : ['flux-3/klein', 'nano-banana-3', 'seedream/5-5', 'nano-banana-2-1'];

  return candidates
    .filter((id) => id !== currentModelId)
    .map((id) => getModelDefinition(id))
    .filter((def) => hasRefs || def.supportsTextToMedia)
    .slice(0, 2);
}

const VISUAL_MISSIONS = [
  {
    tagZh: '电商主图 + Bento',
    tagEn: 'E-Commerce Image',
    titleZh: '手工抹茶陶瓷茶具 · 液态玻璃 Bento + 棚拍套图',
    titleEn: 'Artisan Matcha Set · Liquid Glass Bento + Studio',
    image: '/playbooks/showcase-bento-matcha.jpg',
    missionZh:
      '我要为一套手工抹茶陶瓷茶具做全套上新视觉（电商主图 + 卖点信息图 + 社媒封面），请检索知识库后在画板上为我规划 3 个差异化视觉方向并给出完整策略简报。',
    missionEn:
      'Create a full e-commerce launch visual board for an artisan matcha ceramic set (Liquid Glass Bento spec infographic, luxury studio hero, and social cover). Research playbooks and lay out 3 art directions + strategy brief.',
  },
  {
    tagZh: '高性价比商业视频',
    tagEn: 'Veo 3.1 Lite / Seedance',
    titleZh: '黑曜石音箱 8 秒广告短片 · Veo 3.1 Lite + Seedance 1.0',
    titleEn: 'Obsidian Speaker 8s Commercial · Veo 3.1 Lite + Seedance',
    image: '/playbooks/showcase-obsidian-speaker.jpg',
    missionZh:
      '我想为哑光黑曜石拉丝黄铜无线音箱拍一条 8 秒商业揭幕短片和两条 9:16 社媒广告视频，请优先推荐高性价比视频模型（如 Veo 3.1 Lite / Seedance 1.0 Pro Fast / Gemini Omni 1.2 Flash），为我在画板上规划 3 套可直接生成的视频方案。',
    missionEn:
      'Direct an 8-second commercial reveal and 9:16 social reels for a matte obsidian & brushed brass wireless speaker using value-first video models (Veo 3.1 Lite, Seedance 1.0 Pro Fast, Gemini Omni 1.2 Flash). Publish 3 ready-to-render video cards.',
  },
  {
    tagZh: '全网实时趋势调研',
    tagEn: 'Live Serper Research',
    titleZh: '冷萃茶饮 TikTok / 小红书爆款视觉与视频趋势分析',
    titleEn: 'Live Web Trend Audit · Cold-Brew Tea Social Ads',
    image: '/playbooks/showcase-swiss-poster.jpg',
    missionZh:
      '请先用全网搜索工具（Serper）帮我调研 2026 年精品冷萃茶饮在海外 TikTok 和国内小红书的爆款主图与短视频钩子，抓几张真实参考灵感图，再给我一份深度分析报告并在画板上出 3 套高性价比图文+视频混合方案。',
    missionEn:
      'Use live web search and image search to research top-converting specialty beverage social ad hooks and packaging trends, pull visual moodboard references, give me an executive analysis, and compose 3 cost-smart image + video board cards.',
  },
  {
    tagZh: '人物画报 + 动态短片',
    tagEn: 'Nano Banana 3 + Veo Lite',
    titleZh: 'Kodak Portra 400 创始人人像 + Veo 3.1 Lite 动效短片',
    titleEn: 'Kodak Portra 400 Founder Portrait + Veo 3.1 Lite Clip',
    image: '/playbooks/showcase-kyoto-portrait.jpg',
    missionZh:
      '我想做一组完全去 AI 塑料感、像 Kodak Portra 400 胶片实拍的创始人官网形象照（Nano Banana 3），并延伸一条高性价比动态 Lookbook 短片（Veo 3.1 Lite 或 Seedance 1.0），请在画板上规划图文+视频组合方案。',
    missionEn:
      'Plan a zero-plastic Kodak Portra 400 founder editorial portrait set (Nano Banana 3) paired with an affordable lookbook motion clip (Veo 3.1 Lite or Seedance 1.0). Publish a mixed image + video visual board.',
  },
];

export function VisualAgentBoard({
  user,
  totalPlaybooksCount,
  activePlaybook,
  signInHref,
  initialDraft,
  initialMission,
  initialRemixVars,
  initialSessionId,
  initialRefUrl,
  initialMode,
  initialModelId,
  initialWorkflowMode,
  startFresh = false,
}: {
  user: NavUserSummary;
  initialPlaybooks: PlaybookCardData[];
  totalPlaybooksCount: number;
  activePlaybook?: PlaybookCardData | null;
  signInHref?: string;
  initialDraft?: string;
  initialMission?: string;
  initialRemixVars?: Record<string, string> | null;
  initialSessionId?: string;
  initialRefUrl?: string;
  initialMode?: AgentMode;
  initialModelId?: string;
  initialWorkflowMode?: WorkflowMode;
  startFresh?: boolean;
}) {
  const { locale, t } = useLocale();
  const { paused } = useModelPolicy();
  const isZh = locale === 'zh';
  const starters = VISUAL_MISSIONS.map((m, i) => {
    const translated = !isZh && locale !== 'en';
    const preset = (['matcha', 'speaker', 'tea', 'portrait'] as const)[i];
    const mission = i === 1 ? studioText(locale, 'speakerVideo')
      : studioText(locale, `${preset}Task`) + (i === 3 ? ' ' + studioText(locale, 'portraitVideo') : '');
    return {
      image: m.image,
      title: translated ? studioText(locale, `${preset}Title`) : isZh ? m.titleZh : m.titleEn,
      tag: translated && i === 0 ? studioText(locale, 'photo') : isZh ? m.tagZh : m.tagEn,
      mission: translated ? mission : isZh ? m.missionZh : m.missionEn,
    };
  });
  const ui = getExtraMessages(locale).studioUi;
  const s2 = getSprint2Messages(locale);
  const v3s = getV3ExtraI18n(locale).studioExtra;

  const initialPreset = useMemo(() => {
    if (initialModelId) {
      const def = getModelDefinition(initialModelId);
      return {
        agentMode: def.mediaType as AgentMode,
        preferredModel: def.id,
        preferredRatio: def.mediaType === 'video' ? def.defaultAspectRatio : 'Auto',
      };
    }
    if (activePlaybook) return resolveInitialPlaybookPreset(activePlaybook);
    if (initialMode === 'video') {
      return {
        agentMode: 'video' as AgentMode,
        preferredModel: 'veo-3-1',
        preferredRatio: '16:9',
      };
    }
    return resolveInitialPlaybookPreset(null);
  }, [activePlaybook, initialMode, initialModelId]);

  const [sessionId, setSessionId] = useState(
    () => `board_${Math.random().toString(36).slice(2, 10)}`
  );
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [projectsDrawerOpen, setProjectsDrawerOpen] = useState(false);

  // Pinned Explore template & Remix variables (mutable so New Board / Load Project clears cleanly)
  const [pinnedPlaybook, setPinnedPlaybook] = useState<PlaybookCardData | null>(
    activePlaybook || null
  );
  const [remixVars, setRemixVars] = useState<Record<string, string> | null>(
    initialRemixVars || null
  );

  // Composer state
  const [workflowMode, setWorkflowMode] = useState<WorkflowMode>(
    initialWorkflowMode || 'plan'
  );
  const [originalPrompt, setOriginalPrompt] = useState(false);
  const [submittingOriginal, setSubmittingOriginal] = useState(false);
  const [commandInput, setCommandInput] = useState(initialDraft || '');
  const [preferredModel, setPreferredModel] = useState<string>(initialPreset.preferredModel);
  const [preferredRatio, setPreferredRatio] = useState<string>(initialPreset.preferredRatio);
  const [agentMode, setAgentMode] = useState<AgentMode>(initialPreset.agentMode);
  const [attachedRefs, setAttachedRefs] = useState<AttachedReference[]>(() =>
    initialRefUrl
      ? [{ url: initialRefUrl, role: initialMode === 'video' ? 'first_frame' : 'subject' }]
      : []
  );
  const attachedUrls = useMemo(() => [...new Set(attachedRefs.map(r => r.url))], [attachedRefs]);
  const usesFrames = attachedRefs.some(r => r.role === 'first_frame' || r.role === 'last_frame');
  const [uploading, setUploading] = useState(false);
  const [selectedCard, setSelectedCard] = useState<BoardConceptCard | null>(null);

  // Split-pane UI state (strictly isolated per board session)
  const [canvasTab, setCanvasTab] = useState<CanvasTab>('concepts');
  const [mobilePane, setMobilePane] = useState<'chat' | 'canvas'>('canvas');
  const [loadedBoard, setLoadedBoard] = useState<VisualBoardPayload | null>(null);
  const [cardPrompts, setCardPrompts] = useState<Record<string, string>>({});
  const [cardModels, setCardModels] = useState<Record<string, string>>({});
  const [cardResolutions, setCardResolutions] = useState<Record<string, string>>({});
  const [cardDurations, setCardDurations] = useState<Record<string, number>>({});
  const [cardVersions, setCardVersions] = useState<Record<string, CardVersion[]>>({});
  const [cardActiveVersion, setCardActiveVersion] = useState<Record<string, number>>({});
  const [compareCard, setCompareCard] = useState<BoardConceptCard | null>(null);
  const [convertVideoCard, setConvertVideoCard] = useState<ConvertVideoDraft | null>(null);
  const [expandedPromptCardId, setExpandedPromptCardId] = useState<string | null>(null);
  const [cardRenders, setCardRenders] = useState<Record<string, CardRenderState>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [settingsCardId, setSettingsCardId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [globalNotice, setGlobalNotice] = useState('');
  const [userDefaultModels, setUserDefaultModels] = useState<UserModelPrefs>(
    DEFAULT_USER_MODEL_PREFS
  );
  const [toastNotice, setToastNotice] = useState('');
  const [stitchModalOpen, setStitchModalOpen] = useState(false);
  const [extractingFrameCardId, setExtractingFrameCardId] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastNotice(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastNotice(''), 2800);
  }, []);

  const handleSetDefaultModel = useCallback(
    (mediaType: 'image' | 'video', modelId: string) => {
      const def = getModelDefinition(modelId);
      setUserDefaultModels((prev) => {
        const next: UserModelPrefs =
          mediaType === 'video'
            ? { ...prev, videoModel: def.id }
            : { ...prev, imageModel: def.id };
        writeUserModelPrefs(next);
        return next;
      });
      if (agentMode === mediaType) {
        setPreferredModel(def.id);
      }
      showToast(
        studioText(locale, 'defaultModel') + ' · ' + def.name
      );
    },
    [agentMode, locale, showToast]
  );

  const addAttachedRef = useCallback((url: string, role: ReferenceRole = 'subject') => {
    setAttachedRefs((prev) => {
      if (prev.some((r) => r.url === url)) return prev;
      const next = [...prev, { url, role }].slice(0, MAX_REFERENCES);
      bodyRef.current = {
        ...bodyRef.current,
        attachedImageUrls: next.map((r) => r.url),
        attachedReferences: next,
      };
      return next;
    });
  }, []);

  const updateAttachedRefRole = useCallback((url: string, role: ReferenceRole) => {
    setAttachedRefs((prev) =>
      prev.map((r) => (r.url === url ? { ...r, role } : r))
    );
  }, []);

  const removeAttachedRef = useCallback((url: string) => {
    setAttachedRefs((prev) => prev.filter((r) => r.url !== url));
  }, []);

  const notifyTaskCenter = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aiiv:tasks-updated'));
      window.dispatchEvent(new CustomEvent('aiiv:credits-updated'));
    }
  }, []);

  const extractLastFrameAndPin = useCallback(
    async (videoUrl: string, cardId: string): Promise<string | null> => {
      if (!videoUrl || extractingFrameCardId) return null;
      setExtractingFrameCardId(cardId);
      showToast(
        studioText(locale, 'extracting')
      );
      try {
        const res = await fetch('/api/videos/extract-frame', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ videoUrl }),
        });
        const data = await res.json();
        if (!res.ok || !data.frameUrl) {
          throw new Error(data.error || 'Frame extraction failed');
        }
        const frameUrl = data.frameUrl as string;
        setAttachedRefs((prev) => {
          const rest = prev.filter((r) => r.url !== frameUrl);
          return [{ url: frameUrl, role: 'first_frame' as ReferenceRole }, ...rest].slice(0, MAX_REFERENCES);
        });
        // Update bodyRef synchronously so immediate dispatchMission carries the locked final frame!
        const nextRefs: AttachedReference[] = [
          { url: frameUrl, role: 'first_frame' as ReferenceRole },
          ...attachedRefs.filter((r) => r.url !== frameUrl),
        ].slice(0, MAX_REFERENCES);
        bodyRef.current = {
          ...bodyRef.current,
          attachedImageUrls: nextRefs.map((r) => r.url),
          attachedReferences: nextRefs,
        };
        showToast(
          studioText(locale, 'locked')
        );
        return frameUrl;
      } catch (err) {
        setGlobalNotice(
          err instanceof Error
            ? err.message
            : studioText(locale, 'extractFail')
        );
        return null;
      } finally {
        setExtractingFrameCardId(null);
      }
    },
    [attachedRefs, extractingFrameCardId, locale, showToast]
  );

  const imageModels = useMemo(
    () => MODEL_CATALOG.filter(m => m.mediaType === 'image' && !paused.includes(m.id)),
    [paused]
  );
  const videoModels = useMemo(
    () => MODEL_CATALOG.filter(m => m.mediaType === 'video' && !paused.includes(m.id)),
    [paused]
  );

  const autoLaunchedRef = useRef(false);
  const sessionAutoLoadedRef = useRef(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const lastBoardSessionRef = useRef<string>(sessionId);
  const activeSessionIdRef = useRef<string>(sessionId);
  activeSessionIdRef.current = sessionId;
  const loadProjectAbortRef = useRef<AbortController | null>(null);
  const loadProjectSeqRef = useRef(0);
  const appliedToolCallsRef = useRef<Set<string>>(new Set());
  const cardVersionsRef = useRef(cardVersions);
  cardVersionsRef.current = cardVersions;
  const timelineRef = useRef<HTMLDivElement>(null);
  const followChat = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const jumpToLatest = useCallback(() => {
    const timeline = timelineRef.current;
    followChat.current = true;
    setShowLatest(false);
    if (timeline) timeline.scrollTop = timeline.scrollHeight;
  }, []);
  const refUploadInputRef = useRef<HTMLInputElement>(null);

  const bodyRef = useRef({
    sessionId,
    playbookSlug: pinnedPlaybook?.slug,
    remixVariables: remixVars,
    preferredModel,
    userDefaultModels,
    preferredAspectRatio: preferredRatio === 'Auto' ? undefined : preferredRatio,
    agentMode,
    locale,
    attachedImageUrls: attachedUrls,
    attachedReferences: attachedRefs,
    selectedCard: selectedCard
      ? {
          cardId: selectedCard.cardId,
          label: selectedCard.tag,
          prompt: cardPrompts[selectedCard.cardId] || selectedCard.prompt,
          aspectRatio: selectedCard.aspectRatio,
        }
      : null,
  });
  bodyRef.current = {
    sessionId,
    playbookSlug: pinnedPlaybook?.slug,
    remixVariables: remixVars,
    preferredModel,
    userDefaultModels,
    preferredAspectRatio: preferredRatio === 'Auto' ? undefined : preferredRatio,
    agentMode,
    locale,
    attachedImageUrls: attachedUrls,
    attachedReferences: attachedRefs,
    selectedCard: selectedCard
      ? {
          cardId: selectedCard.cardId,
          label: selectedCard.tag,
          prompt: cardPrompts[selectedCard.cardId] || selectedCard.prompt,
          aspectRatio: selectedCard.aspectRatio,
        }
      : null,
  };

  // Restore saved user default models & unsent empty-composer draft when entering /studio
  useEffect(() => {
    const savedPrefs = readUserModelPrefs();
    setUserDefaultModels(savedPrefs);
    let restoredModelFromDraft = false;
    if (signInHref && user.authenticated) {
      try {
        const pending = sessionStorage.getItem(signInHref);
        sessionStorage.removeItem(signInHref);
        if (pending) setCommandInput(pending);
      } catch { /* Keep the template if storage is unavailable. */ }
    }

    if (startFresh) {
      writeActiveTabSessionId(null);
      writeEmptyDraft(null);
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', '/studio');
      }
    }

    if (
      !startFresh &&
      !initialMission &&
      !activePlaybook &&
      !initialSessionId &&
      !initialRefUrl &&
      !initialMode &&
      !initialModelId &&
      !initialWorkflowMode
    ) {
      const savedDraft = readEmptyDraft();
      if (savedDraft) {
        if (savedDraft.text) setCommandInput(savedDraft.text);
        if (savedDraft.workflowMode) setWorkflowMode(savedDraft.workflowMode);
        if (savedDraft.agentMode) setAgentMode(savedDraft.agentMode);
        if (savedDraft.preferredModel) {
          setPreferredModel(getModelDefinition(savedDraft.preferredModel).id);
          restoredModelFromDraft = true;
        }
        if (savedDraft.preferredRatio) setPreferredRatio(savedDraft.preferredRatio);
        if (Array.isArray(savedDraft.attachedRefs) && savedDraft.attachedRefs.length > 0) {
          setAttachedRefs(savedDraft.attachedRefs);
        }
      }
    }

    if (!restoredModelFromDraft && !initialModelId && !activePlaybook && !initialSessionId) {
      setPreferredModel(
        initialMode === 'video' ? savedPrefs.videoModel : savedPrefs.imageModel
      );
    }
    setDraftHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        body: () => bodyRef.current,
      }),
    []
  );

  const { messages, status, sendMessage, setMessages, stop, error } = useChat({
    id: sessionId,
    transport,
    experimental_throttle: 80,
  });

  const pendingMessagesRef = useRef<{ sessionId: string; messages: UIMessage[] } | null>(null);

  // Apply loaded conversation messages AFTER useChat switches to the new sessionId
  useEffect(() => {
    const pending = pendingMessagesRef.current;
    if (pending && pending.sessionId === sessionId) {
      pendingMessagesRef.current = null;
      setMessages(pending.messages);
    }
  }, [sessionId, setMessages]);

  const isRunning = status === 'submitted' || status === 'streaming';

  // Fetch saved project boards
  const fetchSessions = useCallback(async () => {
    if (!user.authenticated) return;
    try {
      const res = await fetch('/api/sessions');
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch {
      // ignore
    }
  }, [user.authenticated]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Smoothly scroll left chat pane when messages arrive
  useEffect(() => {
    if (followChat.current) jumpToLatest();
  }, [messages, isRunning, mobilePane, jumpToLatest]);

  useEffect(() => {
    setSettingsCardId(null);
    setPreviewId(null);
    jumpToLatest();
  }, [sessionId, jumpToLatest]);

  // Derive live board, inspirations, citations, and tool render states cleanly via useMemo
  const derivedBoardData = useMemo(() => {
    let latestBoardObj: VisualBoardPayload | null = null;
    const kbMap = new Map<string, PlaybookCardData>();
    if (pinnedPlaybook) kbMap.set(pinnedPlaybook.slug, pinnedPlaybook);
    const webImgMap = new Map<string, WebInspirationImage>();
    const webCiteMap = new Map<string, WebCitation>();
    const toolRenderUpdates: Record<string, CardRenderState & { toolCallId?: string }> = {};
    const generated = new Map<string, BoardConceptCard>();

    for (const msg of messages) {
      for (const part of msg.parts || []) {
        const p = part as Record<string, unknown>;
        if (p.type === 'tool-search_playbooks' && p.state === 'output-available' && p.output) {
          const out = p.output as { playbooks?: PlaybookCardData[] };
          for (const pb of out.playbooks || []) {
            if (pb.slug) kbMap.set(pb.slug, pb);
          }
        }
        if (p.type === 'tool-image_search' && p.state === 'output-available' && p.output) {
          const out = p.output as { images?: WebInspirationImage[] };
          for (const im of out.images || []) {
            if (im.imageUrl) webImgMap.set(im.imageUrl, im);
          }
        }
        if (p.type === 'tool-web_search' && p.state === 'output-available' && p.output) {
          const out = p.output as { results?: WebCitation[] };
          for (const r of out.results || []) {
            if (r.link) webCiteMap.set(r.link, r);
          }
        }
        if (p.type === 'tool-publish_visual_board' && p.state === 'output-available' && p.output) {
          latestBoardObj = p.output as VisualBoardPayload;
        }
        if (p.type === 'tool-generate_visual' && p.state === 'output-available' && p.output) {
          const out = p.output as {
            status?: string;
            cardId?: string;
            mediaType?: 'image' | 'video';
            internalTaskId?: string;
            prompt?:string;aspectRatio?:string;resolution?:string;durationSec?:number;
            model?: string;
            costCredits?: number;
            message?: string;
          };
          const cid = out.cardId || 'dir-a';
          const toolCallId = typeof p.toolCallId === 'string' ? p.toolCallId : `${msg.id}:${cid}:${out.internalTaskId || out.status || ''}`;
          if (cid.startsWith('direct-') && out.prompt && out.model && out.mediaType) {
            const def = getModelDefinition(out.model);
            generated.set(cid, {
              cardId: cid,
              tag: studioText(locale, out.mediaType),
              title: out.prompt.slice(0, 55),
              rationale: def.name,
              mediaType: out.mediaType,
              model: out.model,
              prompt: out.prompt,
              aspectRatio: out.aspectRatio || def.defaultAspectRatio,
              resolution: out.resolution || def.defaultResolution,
              durationSec: out.durationSec,
            });
          }
          if (out.status === 'pending' && out.internalTaskId) {
            toolRenderUpdates[cid] = {
              toolCallId,
              taskId: out.internalTaskId,
              status: 'processing',
              mediaType: out.mediaType,
              model: out.model,
              costCredits: out.costCredits,
            };
          } else if (out.status === 'requires_auth') {
            toolRenderUpdates[cid] = { toolCallId, status: 'requires_auth', error: out.message };
          } else if (out.status === 'insufficient_credits') {
            toolRenderUpdates[cid] = { toolCallId, status: 'insufficient_credits', error: out.message };
          } else if (out.status === 'error') {
            toolRenderUpdates[cid] = { toolCallId, status: 'failed', error: out.message };
          }
        }
      }
    }

    return {
      liveBoard: latestBoardObj, generated,
      kbInspirations: Array.from(kbMap.values()),
      webInspirations: Array.from(webImgMap.values()).slice(0, 6),
      webCitations: Array.from(webCiteMap.values()).slice(0, 6),
      toolRenderUpdates,
    };
  }, [messages, pinnedPlaybook, locale]);

  const board = useMemo(() => {
    const live=derivedBoardData.liveBoard;
    let current=live||loadedBoard;
    if(live && loadedBoard){
      for(const c of [...loadedBoard.conceptCards].reverse())if(c.cardId.startsWith('direct-'))current=withDirectCard(current,c);
    }
    for(const c of derivedBoardData.generated.values()){
      if(!current?.conceptCards.some(item=>item.cardId===c.cardId))current=withDirectCard(current,c);
    }
    return current;
  }, [derivedBoardData, loadedBoard]);

  function withDirectCard(existing: VisualBoardPayload | null, directCard: BoardConceptCard): VisualBoardPayload {
    if (existing) return {
      ...existing,
      conceptCards: [directCard, ...existing.conceptCards.filter(c => c.cardId !== directCard.cardId)],
      updatedAt: new Date().toISOString(),
    };
    return {
      boardTitle: directCard.title,
      vertical: directCard.mediaType === 'video' ? 'video' : 'direct',
      strategyBrief: {
        executiveSummary: studioText(locale, 'skip'),
        whyItWorks: directCard.rationale,
        targetAudience: studioText(locale, 'audience'),
        visualFormula: {
          subject: directCard.prompt,
          composition: directCard.aspectRatio,
          lighting: studioText(locale, 'lighting'),
        },
        paletteHex: ['#141413', '#FACC15', '#F7F6F1'],
        requiredInputs: [],
        pitfalls: [],
      },
      conceptCards: [directCard],
      updatedAt: new Date().toISOString(),
    };
  }
  const previewImages = (board?.conceptCards || []).flatMap((card) => {
    const render = cardRenders[card.cardId];
    if (render?.status !== 'completed' || !render.imageUrl || render.mediaType === 'video' ||
        /\.(mp4|webm|mov)(\?|$)/i.test(render.imageUrl)) return [];
    return [{card, url: render.imageUrl}];
  });
  const selectedImage = previewImages.find(({ card }) => card.cardId === selectedCard?.cardId);

  function refineCard(card: BoardConceptCard) {
    const model = getModelDefinition(cardModels[card.cardId] || card.model || preferredModel);
    setOriginalPrompt(false);
    setSelectedCard(card);
    setAgentMode(model.mediaType);
    setPreferredModel(model.id);
    const { aspectRatio } = normalizeMediaParams(model.id, {
      aspectRatio: card.aspectRatio, referenceCount: attachedUrls.length, usesFrames,
    });
    setPreferredRatio(aspectRatio === 'auto' ? 'Auto' : aspectRatio);
    setMobilePane('chat');
    requestAnimationFrame(() => {
      jumpToLatest();
      document.querySelector<HTMLTextAreaElement>('.studio-chat-entry textarea')?.focus({preventScroll:true});
    });
  }

  const kbInspirations = derivedBoardData.kbInspirations;
  const webInspirations = derivedBoardData.webInspirations;
  const webCitations = derivedBoardData.webCitations;
  const totalRefsCount = attachedUrls.length + kbInspirations.length + webInspirations.length;

  // Collect all completed video clips on the current board (including historical versions) for the Stitcher
  const boardVideoClips = useMemo<StitchableClip[]>(() => {
    const seen = new Set<string>();
    const clips: StitchableClip[] = [];
    for (const card of board?.conceptCards || []) {
      const st = cardRenders[card.cardId];
      if (
        st?.status === 'completed' &&
        st.imageUrl &&
        (st.mediaType === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(st.imageUrl))
      ) {
        if (!seen.has(st.imageUrl)) {
          seen.add(st.imageUrl);
          clips.push({
            id: `board-${card.cardId}`,
            url: st.imageUrl,
            title: card.title,
            modelName: getModelDefinition(st.model || card.model).name,
            durationSec: cardDurations[card.cardId] || card.durationSec || 5,
            source: 'board',
          });
        }
      }
    }
    for (const [cid, list] of Object.entries(cardVersions)) {
      for (const ver of list || []) {
        if (ver.mediaType === 'video' && ver.imageUrl && !seen.has(ver.imageUrl)) {
          seen.add(ver.imageUrl);
          clips.push({
            id: `board-ver-${cid}-${ver.version}`,
            url: ver.imageUrl,
            title: `${board?.conceptCards?.find((c) => c.cardId === cid)?.title || cid} (V${ver.version})`,
            modelName: getModelDefinition(ver.model).name,
            durationSec: ver.durationSec || 5,
            source: 'board',
          });
        }
      }
    }
    return clips;
  }, [board, cardRenders, cardDurations, cardVersions]);

  const boardPromptSig = useMemo(() => {
    if (!derivedBoardData.liveBoard) return '';
    return (derivedBoardData.liveBoard.conceptCards || [])
      .map((c) => `${c.cardId}:${c.prompt.length}:${c.prompt.slice(0, 24)}`)
      .join('|');
  }, [derivedBoardData.liveBoard]);

  const toolRenderSig = useMemo(
    () => JSON.stringify(derivedBoardData.toolRenderUpdates),
    [derivedBoardData.toolRenderUpdates]
  );

  useEffect(() => {
    const live = derivedBoardData.liveBoard;
    if (!live || !boardPromptSig) return;
    // Only sync AI-authored prompts when the AI updates the currently active session,
    // never wipe user-edited prompts restored when switching between saved boards.
    if (lastBoardSessionRef.current !== sessionId) {
      lastBoardSessionRef.current = sessionId;
      return;
    }
    setCardPrompts((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const c of live.conceptCards || []) {
        if (next[c.cardId] !== c.prompt) {
          next[c.cardId] = c.prompt;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardPromptSig, sessionId]);

  useEffect(() => {
    const updates = derivedBoardData.toolRenderUpdates;
    if (Object.keys(updates).length === 0) return;
    setCardRenders((prev) => {
      let changed = false;
      const merged = { ...prev };
      for (const [cid, rawUpd] of Object.entries(updates)) {
        const { toolCallId, ...upd } = rawUpd;
        const callKey = toolCallId ? `${sessionId}:${toolCallId}` : '';
        if (callKey && appliedToolCallsRef.current.has(callKey)) continue;

        const existing = merged[cid];
        // Never let a replayed historical tool output overwrite a newer task or a terminal state
        if (existing) {
          if (upd.status === 'processing') {
            if (existing.taskId && upd.taskId && existing.taskId !== upd.taskId) {
              if (callKey) appliedToolCallsRef.current.add(callKey);
              continue;
            }
            if (
              existing.status === 'completed' ||
              existing.status === 'failed' ||
              existing.status === 'requires_auth' ||
              existing.status === 'insufficient_credits'
            ) {
              if (callKey) appliedToolCallsRef.current.add(callKey);
              continue;
            }
          }
          if (
            existing.status === upd.status &&
            existing.taskId === upd.taskId &&
            existing.error === upd.error
          ) {
            if (callKey) appliedToolCallsRef.current.add(callKey);
            continue;
          }
        }
        if (callKey) appliedToolCallsRef.current.add(callKey);
        merged[cid] = upd;
        changed = true;
      }
      return changed ? merged : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolRenderSig, sessionId]);

  const dispatchMission = async (
    overrideText?: string,
    forceMode?: WorkflowMode,
    bodyOverrides?: Partial<typeof bodyRef.current>
  ) => {
    const text = (overrideText ?? commandInput).trim();
    if (!text || isRunning) return;
    const effectiveMode: WorkflowMode = forceMode ?? (overrideText ? 'plan' : workflowMode);

    if (bodyOverrides) {
      bodyRef.current = { ...bodyRef.current, ...bodyOverrides };
    }

    if (!user.authenticated) {
      if (signInHref && !hasBoardActivity) {
        try { sessionStorage.setItem(signInHref, text); } catch { /* Template still available. */ }
        window.location.href = signInHref;
        return;
      }
      const qs = new URLSearchParams();
      qs.set('mission', text);
      if (pinnedPlaybook?.slug) qs.set('playbook', pinnedPlaybook.slug);
      if (remixVars && Object.keys(remixVars).length > 0) {
        qs.set('vars', JSON.stringify(remixVars));
      }
      const nextUrl = `/studio?${qs.toString()}`;
      window.location.href = `/sign-in?next=${encodeURIComponent(nextUrl)}`;
      return;
    }

    setCommandInput('');
    writeEmptyDraft(null);
    setGlobalNotice('');
    jumpToLatest();
    const discussion = conversationOnly(text);
    setMobilePane(discussion ? 'chat' : 'canvas');
    if (!discussion) setCanvasTab('concepts');

    track(effectiveMode === 'direct' ? 'direct' : 'plan');
    await sendMessage({ text }, { body: { workflowMode: effectiveMode } });
    setTimeout(fetchSessions, 1500);
  };

  useEffect(() => {
    if (!draftHydrated) return;
    const clean = initialMission?.trim();
    if (clean && !autoLaunchedRef.current) {
      autoLaunchedRef.current = true;
      writeActiveTabSessionId(null);
      writeEmptyDraft(null);
      if (user.authenticated) {
        if (typeof window !== 'undefined' && window.location.search) {
          window.history.replaceState({}, '', '/studio');
        }
        setMobilePane(conversationOnly(clean) ? 'chat' : 'canvas');
        track('plan');
        void sendMessage({ text: clean }, { body: { workflowMode: 'plan' } });
        setTimeout(fetchSessions, 1500);
      } else {
        setCommandInput(clean);
        setGlobalNotice(ui.signInNotice);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMission, draftHydrated]);

  const handleRenderCard = async (
    card: BoardConceptCard,
    override?: { modelId?: string; resolution?: string; durationSec?: number; newDirectCard?: boolean }
  ) => {
    const prompt = cardPrompts[card.cardId] ?? card.prompt;
    if (!prompt.trim()) return;
    const activeModelId =
      override?.modelId || cardModels[card.cardId] || card.model || preferredModel;
    const norm = normalizeMediaParams(activeModelId, {
      referenceCount: attachedUrls.length, usesFrames,
      aspectRatio: card.aspectRatio,
      resolution: override?.modelId
        ? override.resolution
        : cardResolutions[card.cardId] || card.resolution,
      durationSec: override?.modelId
        ? override.durationSec
        : cardDurations[card.cardId] || card.durationSec,
    });
    const modelDef = norm.def;
    if (attachedUrls.length > modelDef.maxReferences) {
      setGlobalNotice(modelDef.name + ' · ' + studioText(locale, 'pinLimit').replace('{n}', String(modelDef.maxReferences)));
      return;
    }
    if (!modelDef.supportsTextToMedia && attachedUrls.length === 0) {
      setGlobalNotice(
        modelDef.name + ' ' + studioText(locale, 'needRef')
      );
      refUploadInputRef.current?.click();
      return;
    }
    setGlobalNotice('');
    if (override?.newDirectCard) {
      setLoadedBoard(existing => withDirectCard(existing, card));
      setCanvasTab('concepts');
      setMobilePane('canvas');
      setCommandInput('');
      writeEmptyDraft(null);
      track('direct');
    }
    const originSessionId = sessionId;
    setCardRenders((prev) => ({
      ...prev,
      [card.cardId]: { status: 'submitting', model: modelDef.id, mediaType: modelDef.mediaType },
    }));

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          model: modelDef.id,
          aspectRatio: norm.aspectRatio,
          resolution: norm.resolution,
          durationSec: norm.durationSec,
          referenceImageUrls: attachedUrls,
          referenceRoles: attachedRefs,
          sessionId: originSessionId,
          cardId: card.cardId,
          title: card.title,
        }),
      });
      const data = await res.json();
      if (activeSessionIdRef.current !== originSessionId) {
        notifyTaskCenter();
        return;
      }
      if (res.status === 401) {
        setCardRenders((prev) => ({
          ...prev,
          [card.cardId]: {
            status: 'requires_auth',
            error: studioText(locale, 'login'),
          },
        }));
        return;
      }
      if (res.status === 402) {
        setCardRenders((prev) => ({
          ...prev,
          [card.cardId]: {
            status: 'insufficient_credits',
            error: studioText(locale, 'credits'),
          },
        }));
        return;
      }
      if (!res.ok) throw new Error(data.error || studioText(locale, 'retry'));

      setCardRenders((prev) => ({
        ...prev,
        [card.cardId]: {
          taskId: data.internalTaskId,
          status: 'processing',
          mediaType: modelDef.mediaType,
          model: data.model,
          costCredits: data.costCredits,
        },
      }));
      notifyTaskCenter();
    } catch (err) {
      if (activeSessionIdRef.current !== originSessionId) {
        notifyTaskCenter();
        return;
      }
      setCardRenders((prev) => ({
        ...prev,
        [card.cardId]: {
          status: 'failed',
          error: err instanceof Error ? err.message : studioText(locale, 'retry'),
        },
      }));
      notifyTaskCenter();
    }
  };

  const submitComposer = async (overrideText?: string) => {
    if (workflowMode !== 'direct' || !originalPrompt) {
      return dispatchMission(overrideText, workflowMode);
    }
    const prompt = (overrideText ?? commandInput).trim();
    if (!prompt || uploading || isRunning || submittingOriginal) return;
    if (!user.authenticated) {
      // Restore a draft after sign-in. A mission URL would automatically run the text agent.
      writeEmptyDraft({ text: prompt, workflowMode, agentMode, preferredModel, preferredRatio, attachedRefs });
      writeActiveTabSessionId(null);
      window.location.href = '/sign-in?next=/studio';
      return;
    }
    const norm = normalizeMediaParams(preferredModel, {
      aspectRatio: preferredRatio === 'Auto' ? undefined : preferredRatio,
      referenceCount: attachedUrls.length, usesFrames,
    });
    setSubmittingOriginal(true);
    try {
      await handleRenderCard({
        cardId: 'direct-' + crypto.randomUUID(), tag: studioText(locale, norm.def.mediaType),
        title: prompt.slice(0, 55), rationale: norm.def.name, prompt,
        model: norm.def.id, mediaType: norm.def.mediaType, aspectRatio: norm.aspectRatio,
        resolution: norm.resolution, durationSec: norm.durationSec,
      }, { newDirectCard: true });
      void fetchSessions();
    } finally {
      setSubmittingOriginal(false);
    }
  };

  const composerRouting = {
    originalPrompt, submittingOriginal, onSubmit: submitComposer,
    onChangeOriginal(enabled: boolean) {
      if (enabled) setSelectedCard(null);
      setOriginalPrompt(enabled);
    },
    onChangeWorkflowMode(next: WorkflowMode) {
      if (next !== 'direct') setOriginalPrompt(false);
      setWorkflowMode(next);
    },
  };

  const handleSwitchModelAndRetry = (card: BoardConceptCard, nextModelId: string) => {
    const nextDef = getModelDefinition(nextModelId);
    const nextRes = nextDef.defaultResolution;
    const nextDur = nextDef.mediaType === 'video' ? nextDef.defaultDurationSec : undefined;

    setCardModels((prev) => ({ ...prev, [card.cardId]: nextDef.id }));
    setCardResolutions((prev) => ({ ...prev, [card.cardId]: nextRes }));
    if (nextDur) {
      setCardDurations((prev) => ({ ...prev, [card.cardId]: nextDur }));
    } else {
      setCardDurations((prev) => {
        if (!(card.cardId in prev)) return prev;
        const copy = { ...prev };
        delete copy[card.cardId];
        return copy;
      });
    }
    void handleRenderCard(card, {
      modelId: nextDef.id,
      resolution: nextRes,
      durationSec: nextDur,
    });
  };

  const handleRenderAllIdle = () => {
    if (!board) return;
    for (const card of board.conceptCards) {
      const st = cardRenders[card.cardId]?.status || 'idle';
      if (st === 'idle' || st === 'failed') {
        void handleRenderCard(card);
      }
    }
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;

    const remaining = Math.max(0, MAX_REFERENCES - attachedUrls.length);
    if (remaining === 0) {
      setGlobalNotice(
        studioText(locale, 'pinLimit').replace('{n}', String(MAX_REFERENCES))
      );
      return;
    }

    setUploading(true);
    setGlobalNotice('');
    try {
      const uploadedUrls: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (res.status === 401) {
          throw new Error(
            studioText(locale, 'uploadLogin')
          );
        }
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        if (data.url) uploadedUrls.push(data.url);
      }
      if (uploadedUrls.length > 0) {
        track('referenceUpload');
        const defaultRole: ReferenceRole =
          agentMode === 'video' && attachedRefs.length === 0 ? 'first_frame' : 'subject';
        setAttachedRefs((prev) => {
          const existing = new Set(prev.map((r) => r.url));
          const added: AttachedReference[] = uploadedUrls
            .filter((u) => !existing.has(u))
            .map((u, idx) => ({
              url: u,
              role: idx === 0 ? defaultRole : 'style',
            }));
          return [...prev, ...added].slice(0, MAX_REFERENCES);
        });
      }
    } catch (err) {
      setGlobalNotice(
        err instanceof Error
          ? err.message
          : studioText(locale, 'uploadFail')
      );
    } finally {
      setUploading(false);
    }
  };

  const saveOutgoingBoardSnapshot = useCallback(() => {
    const currentlyActive = Boolean(board) || messages.length > 0;
    if (!currentlyActive) {
      writeEmptyDraft({
        text: commandInput,
        workflowMode,
        agentMode,
        preferredModel,
        preferredRatio,
        attachedRefs,
      });
      return;
    }
    writeBoardSnapshot(sessionId, {
      draftInput: commandInput,
      workflowMode,
      agentMode,
      preferredModel,
      preferredRatio,
      convertVideoCard,
      cardModels,
      cardPrompts,
      cardResolutions,
      cardDurations,
      attachedRefs,
      cardVersions,
      cardActiveVersion,
      updatedAt: Date.now(),
    });
  }, [
    board,
    messages.length,
    sessionId,
    commandInput,
    workflowMode,
    agentMode,
    preferredModel,
    preferredRatio,
    convertVideoCard,
    cardModels,
    cardPrompts,
    cardResolutions,
    cardDurations,
    attachedRefs,
    cardVersions,
    cardActiveVersion,
  ]);

  const handleClearPinnedTemplate = () => {
    setPinnedPlaybook(null);
    setRemixVars(null);
    setAgentMode('image');
    setPreferredModel(userDefaultModels.imageModel);
    setPreferredRatio('Auto');
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', '/studio');
    }
  };

  const handleLoadProject = async (id: string) => {
    if (id === sessionId) {
      setProjectsDrawerOpen(false);
      return;
    }
    loadProjectAbortRef.current?.abort();
    const controller = new AbortController();
    loadProjectAbortRef.current = controller;
    const seq = ++loadProjectSeqRef.current;

    try {
      saveOutgoingBoardSnapshot();
      const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, {
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (res.status === 404) {
        writeActiveTabSessionId(null);
        return;
      }
      if (!res.ok || !data || seq !== loadProjectSeqRef.current || controller.signal.aborted) return;
      const snap = readBoardSnapshots()[id];
      const saved = data.session?.activeReportJson as VisualBoardPayload | null;
      let validBoard = saved && saved.conceptCards ? saved : null;
      const restoredRefs: AttachedReference[] = snap?.attachedRefs
        ? [...snap.attachedRefs]
        : (snap?.attachedUrls || []).map((url) => ({ url, role: 'subject' as ReferenceRole }));
      const restoredVersions: Record<string, CardVersion[]> = snap?.cardVersions
        ? Object.fromEntries(
            Object.entries(snap.cardVersions).map(([k, v]) => [k, [...v]])
          )
        : {};
      const restoredActiveVer = snap?.cardActiveVersion ? { ...snap.cardActiveVersion } : {};
      const restoredCardModels = snap?.cardModels ? { ...snap.cardModels } : {};
      const restoredCardResolutions = snap?.cardResolutions ? { ...snap.cardResolutions } : {};
      const restoredCardDurations = snap?.cardDurations ? { ...snap.cardDurations } : {};
      const restoredRenders: Record<string, CardRenderState> = {};

      for (const [cid, list] of Object.entries(restoredVersions)) {
        if (!Array.isArray(list) || list.length === 0) continue;
        const targetVerNum = restoredActiveVer[cid];
        const activeVer =
          list.find((v) => v.version === targetVerNum) || list[list.length - 1];
        if (activeVer) {
          restoredRenders[cid] = {
            status: 'completed',
            taskId: activeVer.taskId,
            imageUrl: activeVer.imageUrl,
            mediaType: activeVer.mediaType,
            model: activeVer.model,
          };
        }
      }

      // Merge authoritative PostgreSQL tasks so in-flight & background-finished renders never disappear!
      const serverTasks: ServerBoardTask[] = Array.isArray(data.tasks) ? data.tasks : [];
      for (const t of serverTasks) {
        const cid = t.cardId || 'dir-a';
        const def = getModelDefinition(t.model);
        if (cid.startsWith('direct-')) {
          validBoard = withDirectCard(validBoard, {
            cardId: cid, tag: studioText(locale, t.mediaType), title: t.title || t.prompt.slice(0, 36),
            rationale: studioText(locale, 'direct'), model: def.id, mediaType: t.mediaType,
            prompt: t.prompt, resolution: t.resolution || def.defaultResolution,
            aspectRatio: t.aspectRatio || def.defaultAspectRatio, durationSec: t.durationSec,
          });
        }
        if (t.status === 'completed' && t.mediaUrl) {
          const existing = restoredVersions[cid] || [];
          const match = existing.find(
            (v) => (t.id && v.taskId === t.id) || v.imageUrl === t.mediaUrl
          );
          if (!match) {
            const nextNum = existing.length + 1;
            const entry: CardVersion = {
              version: nextNum,
              taskId: t.id,
              imageUrl: t.mediaUrl,
              mediaType: t.mediaType === 'video' ? 'video' : 'image',
              model: def.id,
              resolution: t.resolution || def.defaultResolution,
              durationSec: t.durationSec,
              prompt: t.prompt || '',
              createdAt: t.createdAt,
            };
            restoredVersions[cid] = [...existing, entry];
            restoredActiveVer[cid] = nextNum;
          } else {
            restoredActiveVer[cid] = match.version;
          }
          restoredRenders[cid] = {
            status: 'completed',
            taskId: t.id,
            imageUrl: t.mediaUrl,
            mediaType: t.mediaType === 'video' ? 'video' : 'image',
            model: def.id,
            costCredits: t.costCredits,
          };
        } else if (t.status === 'pending' || t.status === 'processing') {
          restoredCardModels[cid] = def.id;
          if (t.resolution) restoredCardResolutions[cid] = t.resolution;
          if (t.durationSec) restoredCardDurations[cid] = t.durationSec;
          restoredRenders[cid] = {
            status: 'processing',
            taskId: t.id,
            mediaType: t.mediaType === 'video' ? 'video' : 'image',
            model: def.id,
            costCredits: t.costCredits,
          };
        } else if (t.status === 'failed') {
          restoredRenders[cid] = {
            status: 'failed',
            taskId: t.id,
            mediaType: t.mediaType === 'video' ? 'video' : 'image',
            model: def.id,
            error: t.errorMessage || 'Generation failed',
          };
        }
      }

      const firstCardDef = validBoard?.conceptCards?.[0]
        ? getModelDefinition(validBoard.conceptCards[0].model)
        : getModelDefinition(userDefaultModels.imageModel);
      const nextAgentMode: AgentMode =
        snap?.agentMode ||
        (firstCardDef.mediaType === 'video' ? 'video' : 'image');
      const nextPreferredModel = snap?.preferredModel
        ? getModelDefinition(snap.preferredModel).id
        : firstCardDef.id;
      const nextPreferredRatio = snap?.preferredRatio || 'Auto';
      const nextWorkflowMode: WorkflowMode = snap?.workflowMode || 'plan';

      const loadedMsgs = (data.messages || []) as UIMessage[];
      pendingMessagesRef.current = { sessionId: id, messages: loadedMsgs };
      appliedToolCallsRef.current.clear();
      activeSessionIdRef.current = id;
      writeActiveTabSessionId(id);

      setSessionId(id);
      setLoadedBoard(validBoard);
      setMobilePane(validBoard ? 'canvas' : 'chat');
      setOriginalPrompt(false);
      setWorkflowMode(nextWorkflowMode);
      setAgentMode(nextAgentMode);
      setPreferredModel(nextPreferredModel);
      setPreferredRatio(nextPreferredRatio);
      setCardModels(restoredCardModels);
      setCardPrompts(snap?.cardPrompts ? { ...snap.cardPrompts } : {});
      setCardResolutions(restoredCardResolutions);
      setCardDurations(restoredCardDurations);
      setCardVersions(restoredVersions);
      setCardActiveVersion(restoredActiveVer);
      setAttachedRefs(restoredRefs);
      setCommandInput(snap?.draftInput || '');
      setCardRenders(restoredRenders);
      setSelectedCard(null);
      setCompareCard(null);
      setExpandedPromptCardId(null);
      setConvertVideoCard(snap?.convertVideoCard || null);
      setPinnedPlaybook(null);
      setRemixVars(null);
      setGlobalNotice('');
      setCanvasTab('concepts');
      setProjectsDrawerOpen(false);
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', '/studio');
      }
    } catch {
      // ignore
    }
  };

  // Auto-open a specific saved board when deep-linked via /studio?session=... OR returning to /studio in the same tab
  useEffect(() => {
    if (!user.authenticated || sessionAutoLoadedRef.current) return;
    if (initialSessionId) {
      sessionAutoLoadedRef.current = true;
      void handleLoadProject(initialSessionId);
      return;
    }
    if (
      !startFresh &&
      !initialMission &&
      !activePlaybook &&
      !initialRefUrl &&
      !initialMode &&
      !initialModelId &&
      !initialWorkflowMode
    ) {
      const lastTabSession = readActiveTabSessionId();
      if (lastTabSession) {
        sessionAutoLoadedRef.current = true;
        void handleLoadProject(lastTabSession);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSessionId, user.authenticated]);

  const handleNewBoard = () => {
    loadProjectAbortRef.current?.abort();
    loadProjectSeqRef.current++;
    saveOutgoingBoardSnapshot();
    writeActiveTabSessionId(null);
    const nextId = `board_${Math.random().toString(36).slice(2, 10)}`;
    pendingMessagesRef.current = { sessionId: nextId, messages: [] };
    appliedToolCallsRef.current.clear();
    activeSessionIdRef.current = nextId;
    setSessionId(nextId);
    setLoadedBoard(null);
    setCardRenders({});
    setCardPrompts({});
    setCardModels({});
    setCardResolutions({});
    setCardDurations({});
    setCardVersions({});
    setCardActiveVersion({});
    setCompareCard(null);
    setSelectedCard(null);
    setExpandedPromptCardId(null);
    setConvertVideoCard(null);
    setAttachedRefs([]);
    setCommandInput('');
    setPinnedPlaybook(null);
    setRemixVars(null);
    setOriginalPrompt(false);
    setWorkflowMode('plan');
    setAgentMode('image');
    setPreferredModel(userDefaultModels.imageModel);
    setPreferredRatio('Auto');
    setGlobalNotice('');
    setCanvasTab('concepts');
    setProjectsDrawerOpen(false);
    writeEmptyDraft(null);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', '/studio');
    }
  };

  const copyPrompt = async (cardId: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(cardId);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Helper to summarize tool calls inside each assistant chat turn cleanly
  const summarizeMessageTools = (msg: UIMessage) => {
    const items: Array<{ label: string; running: boolean }> = [];
    for (const part of msg.parts || []) {
      const p = part as Record<string, unknown>;
      const done = p.state === 'output-available';
      const name=String(p.type).replace(/^tool-/,'');
      if(['creative_brief','find_assets','quote_generation','extract_frame','stitch_clips'].includes(name)){
        items.push({label:opsText(locale,name),running:!done && p.state!=='output-error'});
      } else if (p.type === 'tool-search_playbooks') {
        const out = p.output as { count?: number } | undefined;
        items.push({
          label: done
            ? studioText(locale, 'inspirations') + ' · ' + (out?.count ?? 0)
            : studioText(locale, 'inspire'),
          running: !done,
        });
      } else if (p.type === 'tool-web_search') {
        const out = p.output as { results?: WebCitation[] } | undefined;
        items.push({
          label: done
            ? studioText(locale, 'sources') + ' · ' + (out?.results?.length ?? 0)
            : studioText(locale, 'search'),
          running: !done,
        });
      } else if (p.type === 'tool-image_search') {
        const out = p.output as { images?: WebInspirationImage[] } | undefined;
        items.push({
          label: done
            ? studioText(locale, 'webRefs') + ' · ' + (out?.images?.length ?? 0)
            : studioText(locale, 'refs'),
          running: !done,
        });
      } else if (p.type === 'tool-publish_visual_board') {
        const out = p.output as VisualBoardPayload | undefined;
        items.push({
          label: done
            ? studioText(locale, 'concepts') + ' · ' + (out?.conceptCards?.length ?? 3)
            : studioText(locale, 'compose'),
          running: !done,
        });
      } else if (p.type === 'tool-analyze_webpage') {
        items.push({
          label: done
            ? studioText(locale, 'analyzed')
            : studioText(locale, 'reading'),
          running: !done,
        });
      }
    }
    return items;
  };

  const hasBoardActivity = Boolean(board) || messages.length > 0;

  // Auto-save unsent draft (full composer params) & per-board customizations cleanly to localStorage
  useEffect(() => {
    if (!draftHydrated || pendingMessagesRef.current) return;
    if (!hasBoardActivity) {
      // Never pollute the plain empty-composer draft with URL-injected playbook presets or guest deep-link missions
      if (pinnedPlaybook || (initialDraft && initialDraft === commandInput) || (!user.authenticated && initialMission)) {
        return;
      }
      writeEmptyDraft({
        text: commandInput,
        workflowMode,
        agentMode,
        preferredModel,
        preferredRatio,
        attachedRefs,
      });
      return;
    }
    writeActiveTabSessionId(sessionId);
    writeBoardSnapshot(sessionId, {
      draftInput: commandInput,
      workflowMode,
      agentMode,
      preferredModel,
      preferredRatio,
      convertVideoCard,
      cardModels,
      cardPrompts,
      cardResolutions,
      cardDurations,
      attachedRefs,
      cardVersions,
      cardActiveVersion,
      updatedAt: Date.now(),
    });
  }, [
    draftHydrated,
    hasBoardActivity,
    sessionId,
    commandInput,
    workflowMode,
    agentMode,
    preferredModel,
    preferredRatio,
    convertVideoCard,
    cardModels,
    cardPrompts,
    cardResolutions,
    cardDurations,
    attachedRefs,
    cardVersions,
    cardActiveVersion,
  ]);

  const idleCardsCount = (board?.conceptCards || []).filter((c) => {
    const st = cardRenders[c.cardId]?.status || 'idle';
    return st === 'idle' || st === 'failed';
  }).length;

  // A reply without a board (including a clarification) lives in the chat pane.
  useEffect(() => {
    if (messages.length && !isRunning && !board) setMobilePane('chat');
  }, [messages.length, isRunning, board]);

  // Hide the fixed mobile bottom tab bar while inside an active Studio chat/board so the composer gets full viewport height
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!hasBoardActivity) return;
    document.body.classList.add('studio-active-board');
    const viewport = window.visualViewport;
    const fitKeyboard = () => {
      if (!viewport || viewport.scale > 1.01) return;
      document.body.classList.toggle('studio-short', viewport.height < 510);
      document.body.style.setProperty('--studio-height', Math.round(viewport.height) + 'px');
    };
    fitKeyboard();
    window.addEventListener('resize', fitKeyboard);
    viewport?.addEventListener('resize', fitKeyboard);
    return () => {
      window.removeEventListener('resize', fitKeyboard);
      viewport?.removeEventListener('resize', fitKeyboard);
      document.body.style.removeProperty('--studio-height');
      document.body.classList.remove('studio-active-board', 'studio-short');
    };
  }, [hasBoardActivity]);

  return (
    <div
      className={`relative flex flex-col bg-[#F7F6F1] ${
        hasBoardActivity ? 'h-[calc(min(100dvh,var(--studio-height,100dvh))-3.5rem)] overflow-hidden lg:h-[calc(100dvh-3.5rem)]' : 'dot-grid min-h-[calc(100dvh-3.5rem)]'
      }`}
    >
      {/* Hidden pollers for any in-flight card renders */}
      {Object.entries(cardRenders).map(([cid, st]) =>
        st.status === 'processing' && st.taskId ? (
          <CardPoller
            key={st.taskId}
            taskId={st.taskId}
            sessionId={sessionId}
            onResult={(upd) => {
              setCardRenders((prev) => ({
                ...prev,
                [cid]: { ...prev[cid], ...upd },
              }));
              notifyTaskCenter();
              if (upd.status === 'completed' && upd.imageUrl) {
                const targetCard = board?.conceptCards?.find((c) => c.cardId === cid);
                const modelId =
                  upd.model || cardModels[cid] || targetCard?.model || preferredModel;
                const modelDef = getModelDefinition(modelId);
                const res = resolveCardResolution(
                  modelDef,
                  cardResolutions[cid],
                  targetCard?.resolution
                );
                const dur = resolveCardDuration(
                  modelDef,
                  cardDurations[cid],
                  targetCard?.durationSec
                );
                const usedPrompt = cardPrompts[cid] || targetCard?.prompt || '';
                const existing = cardVersionsRef.current[cid] || [];
                if (
                  !existing.some(
                    (v) =>
                      (st.taskId && v.taskId === st.taskId) ||
                      v.imageUrl === upd.imageUrl
                  )
                ) {
                  const nextVerNum = existing.length + 1;
                  const nextEntry: CardVersion = {
                    version: nextVerNum,
                    taskId: st.taskId,
                    imageUrl: upd.imageUrl!,
                    mediaType: upd.mediaType === 'video' ? 'video' : 'image',
                    model: modelDef.id,
                    resolution: res,
                    durationSec: dur,
                    prompt: usedPrompt,
                    createdAt: new Date().toISOString(),
                  };
                  setCardVersions((prev) => {
                    const list = prev[cid] || [];
                    if (
                      list.some(
                        (v) =>
                          (st.taskId && v.taskId === st.taskId) ||
                          v.imageUrl === upd.imageUrl
                      )
                    ) {
                      return prev;
                    }
                    return { ...prev, [cid]: [...list, nextEntry] };
                  });
                  setCardActiveVersion((av) => ({ ...av, [cid]: nextVerNum }));
                }
              }
            }}
          />
        ) : null
      )}

      {/* Always-mounted hidden reference upload input so every tab & card button works */}
      <input
        ref={refUploadInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Collapsible Saved Projects Drawer (works in both Empty & Active modes) */}
      {projectsDrawerOpen && (
        <>
          <div
            onClick={() => setProjectsDrawerOpen(false)}
            className="fixed inset-0 top-14 z-40 bg-black/20 backdrop-blur-[1px]"
          />
          <aside className="fixed inset-y-0 left-0 top-14 z-50 flex w-72 flex-col border-r border-[#E6E3DA] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-[#141413]">{ui.savedBoards}</span>
              <button
                type="button"
                onClick={() => setProjectsDrawerOpen(false)}
                className="rounded-lg p-1 text-[#7A756A] hover:bg-[#F5F3ED]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleNewBoard}
              className="mb-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#141413] px-3 py-2 text-xs font-bold text-white hover:bg-[#2A2A26]"
            >
              <Plus className="h-3.5 w-3.5 text-[#FACC15]" />
              {ui.newSession}
            </button>
            {!user.authenticated ? (
              <div className="rounded-xl border border-dashed border-[#D6D1C4] bg-[#FAF9F5] p-3.5 text-xs leading-relaxed text-[#666259]">
                <p>{ui.guestNote}</p>
                <Link
                  href={signInHref || '/sign-in?next=/studio'}
                  className="mt-2 inline-block font-bold text-[#141413] underline"
                >
                  {ui.goSignIn}
                </Link>
              </div>
            ) : sessions.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8A8579]">{ui.noSaved}</p>
            ) : (
              <div className="flex-1 space-y-1.5 overflow-y-auto">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => handleLoadProject(s.id)}
                    className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                      s.id === sessionId
                        ? 'bg-[#141413] font-semibold text-white'
                        : 'bg-[#FAF9F5] text-[#3D3A33] hover:bg-[#EFECE4]'
                    }`}
                  >
                    <span className="truncate">{s.title}</span>
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await fetch(`/api/sessions/${encodeURIComponent(s.id)}`, {
                          method: 'DELETE',
                        });
                        deleteBoardSnapshot(s.id);
                        setSessions((prev) => prev.filter((x) => x.id !== s.id));
                        if (s.id === sessionId) handleNewBoard();
                      }}
                      className="p-2 hover:text-rose-400 lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </>
      )}

      {!hasBoardActivity ? (
        /* ================= EMPTY LAUNCHER: CALM CENTERED ENTRY ================= */
        <>
          <div className="border-b border-[#E6E3DA]/80 bg-[#F7F6F1]/90 backdrop-blur-md">
            <div className="mx-auto flex h-12 max-w-[1520px] items-center justify-between gap-3 px-4 sm:h-11 sm:px-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setProjectsDrawerOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-white px-3 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#141413] sm:min-h-0 sm:rounded-lg sm:px-2.5 sm:py-1"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-[#CA8A04]" />
                  {t.studio.boards} ({sessions.length})
                </button>
              </div>
              <Link
                href="/playbooks"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E2DFD5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4E4A42] hover:border-[#141413] hover:text-[#141413] sm:min-h-0 sm:rounded-lg sm:px-2.5 sm:py-1"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#CA8A04]" />
                {t.studio.playbooks} ({totalPlaybooksCount})
              </Link>
            </div>
          </div>

          <main className="mx-auto w-full max-w-[1520px] flex-1 px-3 pb-8 pt-3 sm:px-6 sm:pb-16 sm:pt-6 lg:px-8">
            <div className="mx-auto max-w-5xl space-y-4 py-1 sm:space-y-8 sm:py-2">
              <div className="text-center">
                <div className="mb-3 hidden max-w-full items-center gap-2 rounded-full sm:inline-flex border border-[#E6E3DA] bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-[#5C584F] shadow-2xs sm:py-1 sm:text-xs">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                  <span className="text-balance">{t.studio.badge}</span>
                </div>
                <h1 className="text-balance font-display text-[clamp(1.25rem,5.9vw,1.625rem)] font-bold leading-tight tracking-tight text-[#141413] sm:text-5xl">
                  {t.studio.headline}
                </h1>
                <p className="mx-auto mt-2 max-w-2xl text-[13px] leading-5 text-[#5C584F] max-[359px]:hidden sm:mt-3 sm:leading-relaxed sm:text-sm">
                  {t.studio.sub}
                </p>
              </div>

              {/* Centered Hero Two-Tier Studio Agent Composer */}
              <div className="mx-auto max-w-4xl">
                <AgentComposer
                  variant="hero"
                  value={commandInput}
                  onChange={setCommandInput}
                  {...composerRouting}
                  onStop={stop}
                  isRunning={isRunning}
                  workflowMode={workflowMode}
                  preferredModel={preferredModel}
                  onChangeModel={setPreferredModel}
                  userDefaultModels={userDefaultModels}
                  onSetDefaultModel={handleSetDefaultModel}
                  preferredRatio={preferredRatio}
                  onChangeRatio={setPreferredRatio}
                  agentMode={agentMode}
                  onChangeAgentMode={setAgentMode}
                  attachedRefs={attachedRefs}
                  onChangeAttachmentRole={updateAttachedRefRole}
                  onRemoveAttachment={removeAttachedRef}
                  onUploadFiles={handleUploadFiles}
                  uploading={uploading}
                  selectedCard={
                    selectedCard
                      ? {
                          cardId: selectedCard.cardId,
                          tag: selectedCard.tag,
                          title: selectedCard.title,
                        }
                      : null
                  }
                  onClearSelectedCard={() => setSelectedCard(null)}
                />

                {globalNotice && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      {globalNotice}
                    </span>
                    {(globalNotice.includes('登录') ||
                      globalNotice.toLowerCase().includes('sign in')) && (
                      <Link
                        href={(() => {
                          if (signInHref) return signInHref;
                          const qs = new URLSearchParams();
                          if (commandInput.trim()) qs.set('mission', commandInput.trim());
                          if (pinnedPlaybook?.slug) qs.set('playbook', pinnedPlaybook.slug);
                          if (remixVars && Object.keys(remixVars).length > 0) {
                            qs.set('vars', JSON.stringify(remixVars));
                          }
                          const nextPath = qs.toString() ? `/studio?${qs.toString()}` : '/studio';
                          return `/sign-in?next=${encodeURIComponent(nextPath)}`;
                        })()}
                        className="shrink-0 font-bold underline"
                      >
                        {studioText(locale, 'sign') + ' →'}
                      </Link>
                    )}
                  </div>
                )}
              </div>

              {pinnedPlaybook && (
                <div className="relative flex flex-col gap-4 rounded-3xl border border-[#CA8A04] bg-[#FEFCE8] p-5 shadow-xs sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={handleClearPinnedTemplate}
                    title={studioText(locale, 'dismiss')}
                    className="absolute right-3.5 top-3.5 rounded-lg p-1 text-[#7A5908] hover:bg-[#F3E1A0]/60 hover:text-[#141413]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  {(pinnedPlaybook.previewImageUrl || pinnedPlaybook.referenceImageUrl) && (
                    <PlaybookImage
                      src={pinnedPlaybook.previewImageUrl || pinnedPlaybook.referenceImageUrl || ''}
                      alt={pinnedPlaybook.title}
                      className="h-24 w-32 shrink-0 rounded-2xl border border-[#F3E1A0] object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 pr-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A6700]">
                        {ui.pinnedTemplate}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#E8D07A] bg-white/80 px-2 py-0.5 font-mono text-[10px] font-bold text-[#7A5908]">
                        {agentMode === 'video' ? (
                          <Film className="h-3 w-3" />
                        ) : (
                          <ImageIcon className="h-3 w-3" />
                        )}
                        {agentMode === 'video'
                          ? `${studioText(locale, 'video')} · ${getModelDefinition(preferredModel).name}`
                          : `${studioText(locale, 'image')} · ${getModelDefinition(preferredModel).name}`}
                      </span>
                    </div>
                    <div className="mt-1 text-base font-bold text-[#141413]">
                      {isZh
                        ? pinnedPlaybook.titleZh || pinnedPlaybook.title
                        : pinnedPlaybook.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#5C4911]">
                      {pinnedPlaybook.summary}
                    </p>
                    {remixVars && Object.keys(remixVars).length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-bold text-[#7A5908]">
                          {studioText(locale, 'remix')}
                        </span>
                        {Object.entries(remixVars).map(([k, v]) => (
                          <span
                            key={k}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5C968] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#141413]"
                          >
                            <span className="font-mono text-[10px] text-[#9A6700]">{k}:</span>
                            <span>{v}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setRemixVars((prev) => {
                                  if (!prev) return null;
                                  const next = { ...prev };
                                  delete next[k];
                                  return Object.keys(next).length > 0 ? next : null;
                                })
                              }
                              className="ml-0.5 text-[#8A8579] hover:text-[#141413]"
                              aria-label={`Remove ${k}`}
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const varsSummary =
                        remixVars && Object.keys(remixVars).length > 0
                          ? Object.entries(remixVars)
                              .map(([k, v]) => `${k}=${v}`)
                              .join('、')
                          : '';
                      const isVideoPb = agentMode === 'video';
                      const promptText = isZh
                        ? `请以「${pinnedPlaybook.titleZh || pinnedPlaybook.title}」这套${isVideoPb ? '视频' : '视觉'}玩法为镜头语言与构图基底${varsSummary ? `，并完整适配我定制的产品参数（${varsSummary}）` : ''}。请做跨品类智能重构：保留原模板的节奏、构图与光影逻辑，但彻底替换为我目标产品的真实材质、道具与${isVideoPb ? '环境音效（禁止残留原示例产品特征）' : '视觉细节（禁止残留原示例产品特征）'}，输出 3 套可直接生成的${isVideoPb ? '视频' : '视觉'}方案。`
                        : `Use the "${pinnedPlaybook.title}" ${isVideoPb ? 'video' : 'visual'} playbook as the structural & lighting template${varsSummary ? ` and intelligently adapt it to my custom parameters (${varsSummary})` : ''}. Preserve its camera language and composition rhythm while completely re-authoring materials, props, and ${isVideoPb ? 'foley/audio' : 'surface details'} for my target product (zero leftover nouns from the original example). Publish 3 ready-to-render ${isVideoPb ? 'video' : 'visual'} concepts.`;
                      void dispatchMission(promptText);
                    }}
                    className="shrink-0 rounded-xl bg-[#141413] px-5 py-3 text-xs font-bold text-white hover:bg-[#2A2A26]"
                  >
                    {ui.startWithTemplate}
                  </button>
                </div>
              )}

              {/* 4 Visual Mission Starters */}
              <div>
                <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#666259]">
                    {t.studio.startersTitle}
                  </span>
                  <span className="text-xs text-[#8A8579]">{t.studio.startersHint}</span>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {starters.map((m) => (
                    <button
                      type="button"
                      key={m.image}
                      onClick={() => dispatchMission(m.mission)}
                      className="studio-card group flex flex-col overflow-hidden rounded-2xl text-left"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFECE4]">
                        <img
                          src={m.image}
                          alt={m.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-[#141413]/85 px-2.5 py-1 text-[10.5px] font-semibold text-[#FACC15] backdrop-blur-xs">
                          {m.tag}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="text-sm font-bold leading-snug text-[#141413] group-hover:text-[#9A6700]">
                          {m.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#666259]">
                          {m.mission}
                        </p>
                        <div className="mt-auto pt-3 text-[11px] font-bold text-[#141413]">
                          {t.studio.launchCard}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </main>
        </>
      ) : (
        /* ================= ACTIVE PLAN A: HUMAN-FIRST SPLIT-PANE STUDIO ================= */
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {/* Mobile View Switcher (< lg only) */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E6E3DA] bg-white px-2 py-2 lg:hidden">
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setProjectsDrawerOpen(true)}
                aria-label={t.studio.boards}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-2.5 text-xs font-bold text-[#141413]"
              >
                <FolderKanban className="h-3.5 w-3.5 text-[#CA8A04]" />
                <span className="font-mono text-[11px]">{sessions.length}</span>
              </button>
              <div className="inline-flex min-h-10 min-w-0 items-center rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setMobilePane('chat')}
                  className={`min-h-9 rounded-lg px-2 transition ${
                    mobilePane === 'chat' ? 'bg-[#141413] text-[#FACC15]' : 'text-[#5C584F]'
                  }`}
                >
                  {ui.mobileChat}
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane('canvas')}
                  className={`min-h-9 rounded-lg px-2 transition ${
                    mobilePane === 'canvas' ? 'bg-[#141413] text-[#FACC15]' : 'text-[#5C584F]'
                  }`}
                >
                  {`${ui.mobileCanvas} (${board?.conceptCards?.length ?? 0})`}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNewBoard}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-[#141413] px-3 text-[11.5px] font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5 text-[#FACC15]" />
              <span className="max-[480px]:sr-only">{t.studio.newBoard}</span>
            </button>
          </div>

          {/* ---------------- LEFT PANE: PERMANENT AI CREATIVE DIRECTOR CHAT ---------------- */}
          <aside
            className={`min-h-0 w-full flex-1 flex-col border-r border-[#E6E3DA] bg-white lg:h-full lg:flex-none lg:w-[400px] xl:w-[430px] ${
              mobilePane === 'chat' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Slim Chat Pane Header */}
            <div className="hidden h-12 shrink-0 items-center justify-between border-b border-[#EFECE4] px-3.5 lg:flex">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setProjectsDrawerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E4DC] bg-[#FAF9F5] px-2.5 py-1 text-[11.5px] font-semibold text-[#141413] hover:border-[#141413] hover:bg-white"
                >
                  <FolderKanban className="h-3.5 w-3.5 text-[#CA8A04]" />
                  <span>
                    {t.studio.boards} ({sessions.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleNewBoard}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#2A2A26]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#FACC15]" />
                  <span>{t.studio.newBoard}</span>
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#666259]">
                {isRunning ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin text-[#CA8A04]" />
                    <span className="text-[#9A6700]">{ui.thinking}</span>
                  </>
                ) : (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>{ui.directorReady}</span>
                  </>
                )}
              </span>
            </div>

            {/* Scrollable Human Conversation Timeline */}
            <div
              ref={timelineRef}
              onScroll={({ currentTarget: el }) => {
                if (!el.clientHeight) return;
                followChat.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
                setShowLatest(!followChat.current);
              }}
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-4 [overflow-wrap:anywhere] sm:px-4">
              {messages.map((m, idx) => {
                const text = (m.parts || [])
                  .filter((p) => p.type === 'text')
                  .map((p) => (p as { text: string }).text)
                  .join('\n')
                  .trim();
                const reasoning = (m.parts || [])
                  .filter((p) => p.type === 'reasoning')
                  .map((p) => String((p as { text?: string }).text || ''))
                  .join(' ')
                  .trim();
                const toolItems = m.role === 'assistant' ? summarizeMessageTools(m) : [];
                const isLastMsg = idx === messages.length - 1;

                if (m.role === 'user') {
                  if (!text) return null;
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#141413] px-3.5 py-2.5 text-[13px] leading-relaxed text-white shadow-2xs">
                        {text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={m.id} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#141413] text-[#FACC15]">
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-[11.5px] font-bold text-[#141413]">
                        {ui.directorName}
                      </span>
                    </div>

                    <div className="space-y-2.5 pl-8">
                      {/* Compact single-strip tool status */}
                      {toolItems.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {toolItems.map((ti, tIdx) => (
                            <span
                              key={tIdx}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10.5px] font-medium ${
                                ti.running
                                  ? 'border-[#F3E1A0] bg-[#FEFCE8] text-[#9A6700]'
                                  : 'border-[#EFECE4] bg-[#FAF9F5] text-[#5C584F]'
                              }`}
                            >
                              {ti.running ? (
                                <Loader2 className="h-2.5 w-2.5 animate-spin text-[#CA8A04]" />
                              ) : (
                                <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" />
                              )}
                              <span>{ti.label}</span>
                            </span>
                          ))}
                        </div>
                      )}

                      {m.parts.map((part,i)=>{
                        const p=part as Record<string,unknown>;
                        if(p.state!=='output-available'|| !['tool-extract_frame','tool-stitch_clips'].includes(String(p.type)))return null;
                        const data=p.output as {frameUrl?:string;videoUrl?:string;expiresAt?:string};
                        const url=data?.frameUrl||data?.videoUrl;
                        if(!url?.startsWith('https://')||(data.expiresAt&&Date.parse(data.expiresAt)<=Date.now()))return null;
                        return <a className="block text-xs underline" key={i} href={url} target="_blank" rel="noreferrer">{opsText(locale,data.frameUrl?'extract_frame':'stitch_clips')} ↗</a>
                      })}
                      {/* Live reasoning preview while streaming before text arrives */}
                      {isLastMsg && isRunning && !text && reasoning && (
                        <div className="rounded-xl border border-[#F3E1A0] bg-[#FEFCE8]/70 px-3 py-2 font-mono text-[11px] leading-relaxed text-[#7A5908]">
                          <span className="font-bold">
                            {studioText(locale, 'thinking')}
                          </span>
                          {reasoning.slice(-130)}
                        </div>
                      )}

                      {/* Main Human-Friendly Markdown Reply */}
                      {text ? (
                        <div className="rounded-2xl rounded-tl-sm border border-[#EFECE4] bg-[#FAF9F5] px-3.5 py-3 text-[#22211D]">
                          <SimpleMarkdown content={text} />
                        </div>
                      ) : isLastMsg && isRunning && !reasoning ? (
                        <div className="inline-flex items-center gap-2 rounded-xl border border-[#EFECE4] bg-[#FAF9F5] px-3 py-2 text-xs text-[#666259]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#CA8A04]" />
                          <span>{ui.crafting}</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}

              {/* Pending indicator immediately after user sends message before assistant part appears */}
              {isRunning && messages[messages.length - 1]?.role === 'user' && (
                <div className="flex items-center gap-2 pl-8 text-xs text-[#666259]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#CA8A04]" />
                  <span>{studioText(locale, 'director')}</span>
                </div>
              )}

              {/* Live Serper Web Citations (if any) */}
              {webCitations.length > 0 && !isRunning && (
                <div className="pl-8">
                  <div className="rounded-2xl border border-[#EFECE4] bg-white p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-[#9A6700]">
                      <Globe className="h-3 w-3" />
                      {ui.liveWebSources}
                    </div>
                    <div className="space-y-1.5">
                      {webCitations.slice(0, 4).map((c) => (
                        <a
                          key={c.link}
                          href={c.link}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] font-medium text-[#3D3A33] hover:bg-[#FAF9F5] hover:text-[#141413]"
                        >
                          <span className="truncate">{c.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#8A8579]" />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Friendly Guided Next-Step Suggestion Chips (zero cold-start friction!) */}
              {!isRunning && !board?.promptOnly && messages.length > 0 && (
                <div className="space-y-1.5 pl-8 pt-1">
                  <div className="text-[10.5px] font-bold text-[#8A8579]">{ui.nextSteps}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {board && idleCardsCount > 0 && (
                      <button
                        type="button"
                        onClick={handleRenderAllIdle}
                        className="rounded-full border border-[#141413] bg-[#141413] px-3 py-1 text-[11px] font-semibold text-[#FACC15] transition hover:bg-[#2A2A26]"
                      >
                        {`${ui.renderAll} (${idleCardsCount})`}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAgentMode('video');
                        setPreferredModel(userDefaultModels.videoModel);
                        void dispatchMission(
                          isZh
                            ? '请把最适合转化的主视觉方向，延展策划成一部商业广告片（优先使用我的默认视频模型及 Veo 3.1 Lite / Seedance 1.0 Pro Fast / Gemini Omni 1.2 Flash）。'
                            : 'Extend the strongest visual direction into one commercial (preferring my default video model, Veo 3.1 Lite, Seedance 1.0 Pro Fast, or Gemini Omni 1.2 Flash).',
                          'plan',
                          {
                            agentMode: 'video',
                            preferredModel: userDefaultModels.videoModel,
                          }
                        );
                      }}
                      className="rounded-full border border-[#E2DFD5] bg-white px-3 py-1 text-[11px] font-semibold text-[#3D3A33] transition hover:border-[#141413] hover:text-[#141413]"
                    >
                      {ui.turnVideo}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatchMission(
                          isZh
                            ? '我想换一种更极简奢华的杂志高级风，帮我重新调整现有方案的构图与光影，保持方案数量不变。'
                            : 'Switch the aesthetic to a cleaner minimalist luxury editorial look and refresh the existing concepts without changing their count.'
                        )
                      }
                      className="rounded-full border border-[#E2DFD5] bg-white px-3 py-1 text-[11px] font-semibold text-[#3D3A33] transition hover:border-[#141413] hover:text-[#141413]"
                    >
                      {ui.tryMinimal}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setCanvasTab('strategy'); setMobilePane('canvas'); }}
                      className="rounded-full border border-[#E2DFD5] bg-white px-3 py-1 text-[11px] font-semibold text-[#3D3A33] transition hover:border-[#141413] hover:text-[#141413]"
                    >
                      {ui.readStrategy}
                    </button>
                  </div>
                </div>
              )}

              {/* Inline Error / Notice */}
              {(error || globalNotice) && (
                <div className="pl-8">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] text-rose-800">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {globalNotice || error?.message}
                    </span>
                    {(globalNotice.includes('登录') ||
                      (error?.message || '').toLowerCase().includes('sign in')) && (
                      <Link href="/sign-in" className="shrink-0 font-bold underline">
                        {studioText(locale, 'sign')}
                      </Link>
                    )}
                  </div>
                </div>
              )}

            </div>
            {showLatest && (
              <button type="button" onClick={jumpToLatest}
                className="mx-auto mb-2 flex min-h-9 shrink-0 items-center gap-2 rounded-full border border-[#E7E4DC] bg-white px-3 text-xs font-semibold shadow-sm">
                <ArrowDown size={14} />{studioText(locale, 'latestReply')}
              </button>
            )}

            {/* Docked Sidebar Composer (never overlaps the right canvas!) */}
            <div className="studio-chat-entry shrink-0 border-t border-[#EFECE4] bg-white p-3 max-lg:pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
              <AgentComposer
                variant="sidebar"
                value={commandInput}
                onChange={setCommandInput}
                  {...composerRouting}
                onStop={stop}
                isRunning={isRunning}
                workflowMode={workflowMode}
                preferredModel={preferredModel}
                onChangeModel={setPreferredModel}
                userDefaultModels={userDefaultModels}
                onSetDefaultModel={handleSetDefaultModel}
                preferredRatio={preferredRatio}
                onChangeRatio={setPreferredRatio}
                agentMode={agentMode}
                onChangeAgentMode={setAgentMode}
                attachedRefs={attachedRefs}
                onChangeAttachmentRole={updateAttachedRefRole}
                onRemoveAttachment={removeAttachedRef}
                onUploadFiles={handleUploadFiles}
                uploading={uploading}
                selectedCard={
                  selectedCard
                    ? {
                        cardId: selectedCard.cardId,
                        tag: selectedCard.tag,
                        title: selectedCard.title,
                        preview: selectedImage ? {
                          url: selectedImage.url,
                          open: () => setPreviewId(selectedImage.card.cardId),
                        } : undefined,
                      }
                    : null
                }
                onClearSelectedCard={() => setSelectedCard(null)}
              />
            </div>
          </aside>

          {/* ---------------- RIGHT PANE: CALM TABBED VISUAL STUDIO CANVAS ---------------- */}
          <section
            className={`dot-grid min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:h-full bg-[#F7F6F1] ${
              mobilePane === 'canvas' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Clean Canvas Top Bar: Project Title + 3 Focused View Tabs */}
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[#E6E3DA] bg-[#F7F6F1]/95 px-2 sm:px-4 py-2.5 backdrop-blur-md">
              <div className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
                <h2 className="truncate font-display text-sm font-bold text-[#141413]">
                  {board?.boardTitle || ui.composingTitle}
                </h2>
                {board?.vertical && (
                  <span className="hidden shrink-0 rounded-md border border-[#F3E1A0] bg-[#FEF9E7] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#9A6700] xl:inline">
                    {board.vertical}
                  </span>
                )}
              </div>

              {/* Right Controls: Free Video Stitcher + 3 Focused View Tabs */}
              <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto lg:flex-wrap lg:overflow-visible">
                {user.authenticated && (
                  <button
                    type="button"
                    onClick={() => setStitchModalOpen(true)}
                    className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-xl border border-[#E5C968] bg-[#FEFCE8] px-2.5 py-1.5 text-[11.5px] font-bold text-[#7A5908] transition hover:border-[#141413] hover:bg-[#141413] hover:text-[#FACC15]"
                    title={studioText(locale, 'stitch')}
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    <span className="max-sm:sr-only">{v3s.stitchFilm}</span>
                    {boardVideoClips.length > 0 && (
                      <span className="rounded-md bg-[#141413] px-1.5 py-0.5 font-mono text-[10px] text-[#FACC15]">
                        {boardVideoClips.length}
                      </span>
                    )}
                  </button>
                )}

                <div className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-[#E2DFD5] bg-white p-0.5 text-[11.5px] font-bold">
                <button
                  type="button"
                  onClick={() => setCanvasTab('concepts')}
                  className={`inline-flex min-h-9 shrink-0 whitespace-nowrap items-center gap-1 rounded-lg px-2 py-1.5 transition sm:min-h-0 sm:px-2.5 ${
                    canvasTab === 'concepts'
                      ? 'bg-[#141413] text-[#FACC15]'
                      : 'text-[#5C584F] hover:text-[#141413]'
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>
                    {ui.tabConcepts}
                    {board?.conceptCards?.length ? ` (${board.conceptCards.length})` : ''}
                  </span>
                </button>
                {!board?.promptOnly && (
                  <button
                    type="button"
                    onClick={() => setCanvasTab('strategy')}
                    className={`inline-flex min-h-9 shrink-0 whitespace-nowrap items-center gap-1 rounded-lg px-2 py-1.5 transition sm:min-h-0 sm:px-2.5 ${
                      canvasTab === 'strategy'
                        ? 'bg-[#141413] text-[#FACC15]'
                        : 'text-[#5C584F] hover:text-[#141413]'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{ui.tabStrategy}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCanvasTab('references')}
                  className={`inline-flex min-h-9 shrink-0 whitespace-nowrap items-center gap-1 rounded-lg px-2 py-1.5 transition sm:min-h-0 sm:px-2.5 ${
                    canvasTab === 'references'
                      ? 'bg-[#141413] text-[#FACC15]'
                      : 'text-[#5C584F] hover:text-[#141413]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    {ui.tabRefs}
                    {totalRefsCount > 0 ? ` (${totalRefsCount})` : ''}
                  </span>
                </button>
                </div>
              </div>
            </header>

            {/* Scrollable Canvas Stage */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-7 sm:py-5">
              {/* ============ TAB 1: CONCEPTS & RENDERS (DEFAULT, ULTRA CLEAN!) ============ */}
              {canvasTab === 'concepts' && (
                <div className="mx-auto max-w-5xl space-y-5">
                  {/* Quiet 1-line Strategy Takeaway + Palette Dots */}
                  {board && !board.promptOnly && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E3DA] bg-white px-4 py-3 shadow-2xs">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {board.strategyBrief.paletteHex?.length > 0 && (
                          <div className="flex shrink-0 items-center -space-x-1">
                            {board.strategyBrief.paletteHex.slice(0, 4).map((hex) => (
                              <span
                                key={hex}
                                title={hex}
                                className="h-5 w-5 rounded-full border-2 border-white shadow-2xs"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        )}
                        <p className="line-clamp-1 text-xs font-medium text-[#4E4A42]">
                          {board.strategyBrief.executiveSummary || board.strategyBrief.whyItWorks}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCanvasTab('strategy')}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#9A6700] hover:text-[#141413]"
                      >
                        <span>{ui.fullStrategy}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {!board ? (
                    /* Calm Skeleton while Agent composes concepts */
                    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="flex h-80 animate-pulse flex-col justify-between rounded-3xl border border-[#E6E3DA] bg-white p-5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="h-5 w-24 rounded-full bg-[#EFECE4]" />
                            <div className="h-4 w-16 rounded bg-[#F5F3ED]" />
                          </div>
                          <div className="my-auto space-y-3 py-6 text-center">
                            <div className="mx-auto h-10 w-10 rounded-2xl bg-[#F2EFE8]" />
                            <div className="mx-auto h-4 w-2/3 rounded bg-[#EFECE4]" />
                            <div className="mx-auto h-3 w-4/5 rounded bg-[#F5F3ED]" />
                          </div>
                          <div className="h-9 w-full rounded-xl bg-[#F2EFE8]" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* Adaptive 1-Col / 2-Col / 3-Col Visual Deliverable Cards */
                    <div
                      className={
                        board.conceptCards.length === 1
                          ? 'mx-auto grid max-w-xl grid-cols-1 gap-5'
                          : board.conceptCards.length === 2
                            ? 'grid grid-cols-1 gap-5 xl:grid-cols-2'
                            : 'grid grid-cols-1 gap-5 xl:grid-cols-2 2xl:grid-cols-3'
                      }
                    >
                      {board.conceptCards.map((card) => {
                        const renderState = cardRenders[card.cardId] || { status: 'idle' };
                        const isSelected = selectedCard?.cardId === card.cardId;
                        const settingsOpen = settingsCardId === card.cardId;
                        const promptOpen = expandedPromptCardId === card.cardId;
                        const activePrompt = cardPrompts[card.cardId] ?? card.prompt;
                        const inlinePrompt = board.promptOnly && renderState.status === 'idle' && card.cardId.startsWith('prompt-');
                        const editor = (
                          <div className="w-full space-y-1.5 text-left rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3">
                            <div className="flex items-center justify-between text-[10.5px] font-bold text-[#666259]">
                              <span>{ui.advancedPrompt}</span>
                              <button
                                type="button"
                                onClick={() => copyPrompt(card.cardId, activePrompt)}
                                className="inline-flex items-center gap-1 hover:text-[#141413]"
                              >
                                {copiedId === card.cardId ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                {ui.copy}
                              </button>
                            </div>
                            <textarea
                              rows={inlinePrompt ? 7 : 4}
                              value={activePrompt}
                              onChange={(e) =>
                                setCardPrompts((prev) => ({
                                  ...prev,
                                  [card.cardId]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-[#DFDCD2] bg-white p-2.5 font-mono text-base lg:text-[11px] leading-relaxed text-[#141413] focus:border-[#141413] focus:outline-none"
                            />
                          </div>
                        );
                        const activeModelId = cardModels[card.cardId] || card.model || preferredModel;
                        const norm = normalizeMediaParams(activeModelId, {
                          referenceCount: attachedUrls.length, usesFrames,
                          aspectRatio: card.aspectRatio,
                          resolution: cardResolutions[card.cardId] || card.resolution,
                          durationSec: cardDurations[card.cardId] || card.durationSec,
                        });
                        const activeModelDef = norm.def;
                        const isVideoCard = activeModelDef.mediaType === 'video';
                        const activeResolution = norm.resolution;
                        const activeDuration = norm.durationSec;
                        const allowedDurations = getAllowedDurationsForModel(
                          activeModelDef,
                          activeResolution, attachedUrls.length, usesFrames
                        );
                        const liveCredits = norm.credits;
                        const cardNeedsRef =
                          !activeModelDef.supportsTextToMedia && attachedUrls.length === 0;
                        const migratedFromLegacy =
                          !cardModels[card.cardId] && isLegacyModelAlias(card.model);
                        const showConvertBanner =
                          convertVideoCard?.cardId === card.cardId && isVideoCard;
                        const isRenderedVideo =
                          renderState.mediaType === 'video' ||
                          Boolean(
                            renderState.imageUrl &&
                              /\.(mp4|webm|mov)(\?|$)/i.test(renderState.imageUrl)
                          );

                        return (
                          <article
                            key={card.cardId}
                            className={`flex flex-col overflow-hidden rounded-3xl border bg-white transition ${
                              isSelected
                                ? 'border-[#141413] ring-2 ring-[#141413]/15 shadow-lg'
                                : 'border-[#E6E3DA] hover:border-[#CFC8B8] shadow-2xs'
                            }`}
                          >
                            {/* Clean Artboard Stage — Fixed 4:3 ONLY for rendered media; flexible height for idle/loading so CTA is NEVER clipped! */}
                            <div
                              className={`relative flex w-full items-center justify-center border-b border-[#EFECE4] bg-[#FAF9F5] ${
                                renderState.status === 'completed' && renderState.imageUrl
                                  ? 'overflow-hidden lg:aspect-[4/3]'
                                  : 'min-h-[268px]'
                              }`}
                            >
                              {renderState.status === 'completed' && renderState.imageUrl ? (
                                isRenderedVideo ? (
                                  <>
                                    <video
                                      src={renderState.imageUrl}
                                      controls
                                      loop
                                      playsInline
                                      className="max-h-[60dvh] w-full bg-black object-contain lg:h-full lg:max-h-none"
                                    />
                                    <a
                                      href={renderState.imageUrl}
                                      download
                                      target="_blank"
                                      rel="noreferrer"
                                      className="absolute right-3 top-3 rounded-xl bg-black/70 p-3 text-white backdrop-blur-xs lg:rounded-lg lg:p-1.5 hover:bg-black"
                                      title="Download MP4"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </a>
                                    <button
                                      type="button"
                                      disabled={extractingFrameCardId === card.cardId}
                                      onClick={() =>
                                        void extractLastFrameAndPin(
                                          renderState.imageUrl!,
                                          card.cardId
                                        )
                                      }
                                      className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2.5 py-1 text-[10.5px] font-bold text-[#FACC15] backdrop-blur-xs transition hover:bg-black disabled:opacity-60"
                                      title={
                                        studioText(locale, 'frame')
                                      }
                                    >
                                      {extractingFrameCardId === card.cardId ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <Scissors className="h-3 w-3" />
                                      )}
                                      {v3s.grabLastFrame}
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button type="button" className="block w-full lg:h-full"
                                      aria-label={studioText(locale, 'fullscreen') + ' · ' + card.title}
                                      onClick={() => setPreviewId(card.cardId)}>
                                      <img src={renderState.imageUrl} alt={card.title}
                                        className="max-h-[60dvh] w-full object-contain lg:h-full lg:max-h-none lg:object-cover" />
                                    </button>
                                    <div className="absolute right-3 top-3 flex gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewId(card.cardId)}
                                        className="rounded-xl bg-black/70 p-3 text-white backdrop-blur-xs lg:rounded-lg lg:p-1.5 hover:bg-black"
                                        title={studioText(locale, 'fullscreen')}
                                      >
                                        <Maximize2 className="h-3.5 w-3.5" />
                                      </button>
                                      <a
                                        href={renderState.imageUrl}
                                        download
                                        target="_blank"
                                        rel="noreferrer"
                                        className="rounded-xl bg-black/70 p-3 text-white backdrop-blur-xs lg:rounded-lg lg:p-1.5 hover:bg-black"
                                        title={studioText(locale, 'download')}
                                      >
                                        <Download className="h-3.5 w-3.5" />
                                      </a>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => addAttachedRef(renderState.imageUrl!, 'subject')}
                                      className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-lg bg-white/92 px-2.5 py-1 text-[11px] font-bold text-[#141413] shadow-xs hover:bg-white"
                                    >
                                      <RefreshCw className="h-3 w-3 text-[#CA8A04]" />
                                      {studioText(locale, 'pin')}
                                    </button>
                                  </>
                                )
                              ) : renderState.status === 'submitting' ||
                                renderState.status === 'processing' ? (
                                <div className="flex flex-col items-center p-6 text-center">
                                  <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#CA8A04]" />
                                  <div className="text-xs font-bold text-[#141413]">
                                    {activeModelDef.name}{' '}
                                    {studioText(locale, 'rendering')} {activeResolution}…
                                  </div>
                                  <p className="mt-1 text-[11px] text-[#7A756A]">
                                    {isVideoCard
                                      ? studioText(locale, 'shortVideo')
                                      : studioText(locale, 'shortImage')}
                                  </p>
                                </div>
                              ) : (
                                /* Human-Friendly Concept Preview Stage (Title + Rationale + Primary Render CTA) */
                                <div className="flex w-full flex-col justify-between gap-3 p-4">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-2.5 py-0.5 text-[10.5px] font-bold text-[#FACC15]">
                                      {isVideoCard ? (
                                        <Film className="h-3 w-3" />
                                      ) : (
                                        <ImageIcon className="h-3 w-3" />
                                      )}
                                      {card.tag}
                                    </span>
                                    <span className="rounded-md border border-[#E2DFD5] bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#5C584F]">
                                      {card.aspectRatio} · {activeResolution}
                                      {isVideoCard && activeDuration ? ` · ${activeDuration}s` : ''}
                                    </span>
                                  </div>

                                  <div className="my-auto flex flex-col items-center px-1.5 py-2 text-center">
                                    {inlinePrompt ? editor : (
                                      <>
                                        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E7E4DC] bg-white text-[#CA8A04] shadow-2xs">
                                          {isVideoCard ? (
                                            <Film className="h-5 w-5" />
                                          ) : (
                                            <Sparkles className="h-5 w-5" />
                                          )}
                                        </div>
                                        <h3 className="font-display text-[15px] font-bold leading-snug text-[#141413]">
                                          {card.title}
                                        </h3>
                                        <p className="mt-1 line-clamp-2 max-w-md text-xs leading-relaxed text-[#5C584F]">
                                          {card.rationale}
                                        </p>
                                      </>
                                    )}

                                    {cardNeedsRef ? (
                                      <button
                                        type="button"
                                        onClick={() => refUploadInputRef.current?.click()}
                                        className="mt-3.5 inline-flex items-center gap-2 rounded-xl border border-[#CA8A04] bg-[#FEFCE8] px-4 py-2.5 text-xs font-bold text-[#9A6700] shadow-xs transition hover:bg-[#FEF08A]"
                                      >
                                        <ImagePlus className="h-3.5 w-3.5" />
                                        <span>{v3s.uploadRefFirst}</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={!activePrompt.trim()}
                                        onClick={() => handleRenderCard(card)}
                                        className="mt-3.5 inline-flex items-center gap-2 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#2A2A26]"
                                      >
                                        {renderState.status === 'failed' ? (
                                          <RefreshCw className="h-3.5 w-3.5 text-[#FACC15]" />
                                        ) : (
                                          <Wand2 className="h-3.5 w-3.5 text-[#FACC15]" />
                                        )}
                                        <span>
                                          {renderState.status === 'failed'
                                            ? `${v3s.retryModel} · ${liveCredits} ${ui.crUnit}`
                                            : `${isVideoCard ? ui.renderVideo : ui.renderNow} · ${liveCredits} ${ui.crUnit}`}
                                        </span>
                                      </button>
                                    )}
                                  </div>

                                  <div className="truncate text-center font-mono text-[10px] text-[#9A9486]">
                                    {activeModelDef.name} ·{' '}
                                    {isZh ? activeModelDef.bestForZh : activeModelDef.bestFor}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Clean Card Control Bar */}
                            <div className="flex flex-col gap-3 p-4">
                              {/* Show title/rationale + Version History + Contextual AI Next Moves once rendered */}
                              {renderState.status === 'completed' && (
                                <div className="space-y-2.5">
                                  <div>
                                    <h3 className="text-sm font-bold text-[#141413]">{card.title}</h3>
                                    <p className="mt-0.5 line-clamp-2 text-xs text-[#5C584F]">
                                      {card.rationale}
                                    </p>
                                  </div>

                                  {/* Version History Switcher (V1 / V2 / V3 + Compare) */}
                                  {(cardVersions[card.cardId] || []).length > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-[#EFECE4] bg-[#FAF9F5] px-2.5 py-1.5">
                                      <div className="flex flex-wrap items-center gap-1">
                                        <History className="mr-0.5 h-3 w-3 text-[#8A8579]" />
                                        {(cardVersions[card.cardId] || []).map((ver) => {
                                          const activeVerNum =
                                            cardActiveVersion[card.cardId] ||
                                            (cardVersions[card.cardId] || []).length;
                                          const isActiveVer = ver.version === activeVerNum;
                                          return (
                                            <button
                                              key={ver.version}
                                              type="button"
                                              onClick={() => {
                                                setCardActiveVersion((prev) => ({
                                                  ...prev,
                                                  [card.cardId]: ver.version,
                                                }));
                                                setCardRenders((prev) => ({
                                                  ...prev,
                                                  [card.cardId]: {
                                                    ...prev[card.cardId],
                                                    status: 'completed',
                                                    taskId: ver.taskId,
                                                    imageUrl: ver.imageUrl,
                                                    mediaType: ver.mediaType,
                                                    model: ver.model,
                                                  },
                                                }));
                                                if (ver.prompt) {
                                                  setCardPrompts((prev) => ({
                                                    ...prev,
                                                    [card.cardId]: ver.prompt,
                                                  }));
                                                }
                                              }}
                                              className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold transition ${
                                                isActiveVer
                                                  ? 'bg-[#141413] text-[#FACC15]'
                                                  : 'bg-white text-[#5C584F] hover:text-[#141413]'
                                              }`}
                                            >
                                              V{ver.version}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      {(cardVersions[card.cardId] || []).length >= 2 && (
                                        <button
                                          type="button"
                                          onClick={() => setCompareCard(card)}
                                          className="inline-flex items-center gap-1 rounded-md border border-[#DFDCD2] bg-white px-2 py-0.5 text-[10px] font-bold text-[#141413] hover:border-[#141413]"
                                        >
                                          <GitCompareArrows className="h-3 w-3 text-[#CA8A04]" />
                                          {s2.versions.compare}
                                        </button>
                                      )}
                                    </div>
                                  )}

                                  {/* Contextual Dynamic AI Next-Step Recommendations */}
                                  <div className="space-y-1.5">
                                    <div className="text-[10px] font-bold text-[#8A8579]">
                                      {s2.nextActions.title}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {(isRenderedVideo
                                        ? [
                                            {
                                              label: s2.nextActions.videoCover,
                                              mode: 'image' as AgentMode,
                                              model: 'nano-banana-3',
                                              prompt: isZh
                                                ? `基于刚完成的视频方案「${card.title}」，为我设计 1 套高点击率视频封面主图（含吸睛构图与留白），保持同一视觉风格与商品外观。`
                                                : `Design a high-CTR video thumbnail poster matching the exact visual identity of the completed video "${card.title}".`,
                                            },
                                            {
                                              label: s2.nextActions.toVertical,
                                              mode: 'video' as AgentMode,
                                              model: activeModelDef.id,
                                              prompt: isZh
                                                ? `把视频方案「${card.title}」重构为 9:16 竖屏短视频（适配 TikTok / 小红书 / Reels），重新优化竖屏构图、前景层次与前 2 秒抓眼钩子。`
                                                : `Adapt the video concept "${card.title}" into a 9:16 vertical reel for TikTok/Reels with an eye-catching 2-second hook.`,
                                            },
                                            {
                                              label: s2.nextActions.extendNextShot,
                                              mode: 'video' as AgentMode,
                                              model: userDefaultModels.videoModel,
                                              extractLastFrame: true,
                                              prompt: isZh
                                                ? `我已经把上一镜「${card.title}」的最后一帧锁定为本次视频首帧（first_frame），请紧接着规划无缝衔接的下一个镜头（Scene 2），延续完全一致的构图起点、光线、色调与产品动作节奏，优先选用高性价比且支持首帧图生视频的模型。`
                                                : `I have locked the exact final frame of "${card.title}" as our First Frame reference. Storyboard the seamless next shot (Scene 2) starting directly from that frame, matching lighting, color grade, and motion tempo using value-first I2V models.`,
                                            },
                                            {
                                              label: s2.nextActions.redesignMotion,
                                              mode: 'video' as AgentMode,
                                              model: activeModelDef.id,
                                              prompt: isZh
                                                ? `保持商品与场景不变，为「${card.title}」重新设计一套更有电影冲击力的镜头运动与微距特写节奏。`
                                                : `Keep the product and set identical, but redesign "${card.title}" with bolder cinematic camera choreography and macro pacing.`,
                                            },
                                          ]
                                        : [
                                            {
                                              label: s2.nextActions.whiteBg,
                                              mode: 'image' as AgentMode,
                                              model: 'nano-banana-3',
                                              prompt: isZh
                                                ? `以刚生成的「${card.title}」商品主体为锁定参考图，输出一张纯净无杂质的商业级纯白底商品主图（Amazon / 京东规范，柔和底部接触阴影）。`
                                                : `Using the completed "${card.title}" product as Subject Lock reference, create a crisp pure-white-background studio packshot with soft natural contact shadow.`,
                                            },
                                            {
                                              label: s2.nextActions.specInfographic,
                                              mode: 'image' as AgentMode,
                                              model: 'nano-banana-3',
                                              prompt: isZh
                                                ? `以刚生成的「${card.title}」商品主体为参考图，制作一张 16:9 苹果液态玻璃 Bento 风格的核心卖点参数信息图。`
                                                : `Using "${card.title}" as Subject Lock reference, design a 16:9 Apple Liquid Glass Bento feature & spec infographic.`,
                                            },
                                            {
                                              label: s2.nextActions.toAdVideo,
                                              mode: 'video' as AgentMode,
                                              model: userDefaultModels.videoModel,
                                              prompt: isZh
                                                ? `以刚生成的「${card.title}」成品图作为视频首帧参考，为我策划 3 套高性价比商业广告视频方案（优先使用我的默认视频模型及 Veo 3.1 Lite / Seedance 1.0 Pro Fast / Gemini Omni 1.2 Flash），写出丝滑运镜、光影流动与原生声效。`
                                                : `Use the finished "${card.title}" image as First Frame reference and direct 3 cost-smart commercial ad video concepts (preferring my default video model, Veo 3.1 Lite, Seedance 1.0 Pro Fast, or Gemini Omni 1.2 Flash) with fluid camera motion and foley.`,
                                            },
                                            {
                                              label: s2.nextActions.xhsPortrait,
                                              mode: 'image' as AgentMode,
                                              model: 'seedream/5-5',
                                              prompt: isZh
                                                ? `延续「${card.title}」的品牌调性与主体，适配一张 3:4 竖版小红书/Instagram 种草生活场景封面图，顶部留出标题排版区。`
                                                : `Adapt "${card.title}" into a 3:4 vertical Xiaohongshu / Instagram lifestyle cover with clean negative space at the top for headlines.`,
                                            },
                                          ]
                                      ).map((act) => (
                                        <button
                                          key={act.label}
                                          type="button"
                                          disabled={extractingFrameCardId === card.cardId}
                                          onClick={async () => {
                                            let nextRefs = attachedRefs;
                                            if (
                                              isRenderedVideo &&
                                              'extractLastFrame' in act &&
                                              act.extractLastFrame &&
                                              renderState.imageUrl
                                            ) {
                                              const frameUrl = await extractLastFrameAndPin(
                                                renderState.imageUrl,
                                                card.cardId
                                              );
                                              if (frameUrl) {
                                                nextRefs = [
                                                  { url: frameUrl, role: 'first_frame' as ReferenceRole },
                                                  ...attachedRefs.filter((r) => r.url !== frameUrl),
                                                ].slice(0, MAX_REFERENCES);
                                              }
                                            } else if (!isRenderedVideo && renderState.imageUrl) {
                                              const role: ReferenceRole =
                                                act.mode === 'video' ? 'first_frame' : 'subject';
                                              addAttachedRef(renderState.imageUrl, role);
                                              if (!attachedRefs.some((r) => r.url === renderState.imageUrl)) {
                                                nextRefs = [
                                                  ...attachedRefs,
                                                  { url: renderState.imageUrl, role },
                                                ].slice(0, MAX_REFERENCES);
                                              }
                                            }
                                            setOriginalPrompt(false);
                                            setSelectedCard(card);
                                            setAgentMode(act.mode);
                                            setPreferredModel(act.model);
                                            void dispatchMission(act.prompt, 'plan', {
                                              agentMode: act.mode,
                                              preferredModel: act.model,
                                              attachedImageUrls: nextRefs.map((r) => r.url),
                                              attachedReferences: nextRefs,
                                              selectedCard: {
                                                cardId: card.cardId,
                                                label: card.tag,
                                                prompt: cardPrompts[card.cardId] || card.prompt,
                                                aspectRatio: card.aspectRatio,
                                              },
                                            });
                                          }}
                                          className="min-h-9 rounded-full border border-[#E2DFD5] bg-white px-2.5 py-1 text-xs lg:min-h-0 lg:text-[10.5px] font-semibold text-[#3D3A33] transition hover:border-[#141413] hover:bg-[#141413] hover:text-[#FACC15] disabled:opacity-50"
                                        >
                                          {act.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              )}

                              {renderState.status === 'requires_auth' && (
                                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                                  <span>{ui.signInToRender}</span>
                                  <Link href="/sign-in" className="font-bold underline">
                                    {ui.goSignIn}
                                  </Link>
                                </div>
                              )}
                              {renderState.status === 'insufficient_credits' && (
                                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                                  <span>{renderState.error}</span>
                                  <Link href="/pricing" className="font-bold underline">
                                    {ui.topUp}
                                  </Link>
                                </div>
                              )}
                              {renderState.status === 'failed' && (() => {
                                const friendly = formatFriendlyRenderError(
                                  renderState.error,
                                  v3s.errors
                                );
                                const filtered = isContentFilterError(friendly.technical) || isPersonReferenceLimit(friendly.technical);
                                const fallbackModels = filtered ? [] : getFallbackModelsForCard(
                                  activeModelDef.id,
                                  activeModelDef.mediaType,
                                  attachedUrls.length > 0
                                );
                                return (
                                  <div className="space-y-2.5 rounded-2xl border border-amber-200/90 bg-amber-50/75 p-3 text-left">
                                    <div className="flex items-start gap-2">
                                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="text-[11.5px] font-bold text-[#141413]">
                                            {friendly.title}
                                          </span>
                                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-800">
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            {v3s.autoRefunded}
                                          </span>
                                        </div>
                                        <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#5C584F]">
                                          {friendly.advice}
                                        </p>
                                        {friendly.technical && (
                                          <p className="mt-1 truncate font-mono text-[9.5px] text-[#9A9486]" title={friendly.technical}>
                                            {v3s.detailPrefix}
                                            {friendly.technical}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!filtered) return handleRenderCard(card);
                                          setSettingsCardId(null);
                                          setExpandedPromptCardId(card.cardId);
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-2.5 py-1.5 text-[10.5px] font-bold text-[#FACC15] transition hover:bg-[#2A2A26]"
                                      >
                                        {!filtered && <RefreshCw className="h-3 w-3" />}
                                        <span>
                                          {filtered ? ui.advancedPrompt : `${v3s.retry} (${liveCredits} ${ui.crUnit})`}
                                        </span>
                                      </button>

                                      {fallbackModels.map((alt) => (
                                        <button
                                          key={alt.id}
                                          type="button"
                                          onClick={() => handleSwitchModelAndRetry(card, alt.id)}
                                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5C968] bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-[#141413] transition hover:border-[#141413] hover:bg-[#FEFCE8]"
                                        >
                                          <Zap className="h-3 w-3 text-[#CA8A04]" />
                                          <span>{v3s.tryAlt(alt.name, normalizeMediaParams(alt.id, { referenceCount: attachedUrls.length, usesFrames }).credits)}</span>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })()}

                              {/* Optional Prompt Editor (hidden by default so beginners aren't overwhelmed!) */}
                              {promptOpen && !inlinePrompt && editor}

                              {/* Inline Image -> Video Conversion Assistant */}
                              {showConvertBanner && convertVideoCard && (
                                <div className="space-y-2.5 rounded-2xl border border-[#E5C968] bg-[#FEFCE8] p-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#141413]">
                                        <Film className="h-3.5 w-3.5 text-[#CA8A04]" />
                                        <span>{v3s.convertTitle}</span>
                                      </div>
                                      <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#6E5611]">
                                        {v3s.convertSub}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10px] font-bold text-[#7A5908]">
                                      {v3s.motionLabel}
                                    </span>
                                    {(
                                      [
                                        { id: 'push', label: v3s.motionPush },
                                        { id: 'orbit', label: v3s.motionOrbit },
                                        { id: 'auto', label: v3s.motionAuto },
                                      ] as const
                                    ).map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() =>
                                          setConvertVideoCard((prev) =>
                                            prev ? { ...prev, motion: opt.id } : null
                                          )
                                        }
                                        className={`rounded-lg border px-2 py-0.5 text-[10.5px] font-semibold transition ${
                                          convertVideoCard.motion === opt.id
                                            ? 'border-[#141413] bg-[#141413] text-[#FACC15]'
                                            : 'border-[#E5C968] bg-white text-[#5C4911] hover:border-[#141413]'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                    <span className="font-mono text-[10px] text-[#7A5908]">
                                      {activeModelDef.name} · {activeResolution}
                                      {activeDuration ? ` · ${activeDuration}s` : ''} ·{' '}
                                      {liveCredits} {ui.crUnit}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const prevId = convertVideoCard.prevModelId;
                                          const prevDef = getModelDefinition(prevId);
                                          setCardModels((prev) => ({
                                            ...prev,
                                            [card.cardId]: prevId,
                                          }));
                                          setCardResolutions((prev) => ({
                                            ...prev,
                                            [card.cardId]: resolveCardResolution(
                                              prevDef,
                                              undefined,
                                              card.resolution
                                            ),
                                          }));
                                          setCardDurations((prev) => {
                                            const next = { ...prev };
                                            delete next[card.cardId];
                                            return next;
                                          });
                                          setConvertVideoCard(null);
                                        }}
                                        className="rounded-lg border border-[#DFC97B] bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#5C4911] hover:border-[#141413]"
                                      >
                                        {v3s.cancel}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const motionText =
                                            convertVideoCard.motion === 'push'
                                              ? isZh
                                                ? '缓慢推进（Slow Push-In）'
                                                : 'slow macro push-in'
                                              : convertVideoCard.motion === 'orbit'
                                                ? isZh
                                                  ? '180°/360° 环绕运镜（Orbit）'
                                                  : 'smooth cinematic orbit'
                                                : isZh
                                                  ? '最匹配本商品的商业运镜'
                                                  : 'director-recommended commercial camera motion';
                                          setOriginalPrompt(false);
                                          setSelectedCard(card);
                                          setAgentMode('video');
                                          setPreferredModel(activeModelDef.id);
                                          setConvertVideoCard(null);
                                          const convertPrompt = isZh
                                            ? `请将方案「${card.title}」（${card.cardId}）从静态图片改写为适合 ${activeModelDef.name}（${activeDuration || activeModelDef.defaultDurationSec || 5}秒 · ${activeResolution} · ${card.aspectRatio}）的视频脚本提示词。保留商品主体、构图与品牌色彩，运镜采用${motionText}，写出带时间轴的镜头动作、物理细节与原生音效；其余方案卡片保持不变。`
                                            : `Convert concept "${card.title}" (${card.cardId}) from a static image into a timed video prompt for ${activeModelDef.name} (${activeDuration || activeModelDef.defaultDurationSec || 5}s, ${activeResolution}, ${card.aspectRatio}). Preserve the exact product subject, framing, and brand palette, use ${motionText}, and write beat-by-beat motion + physics + foley cues. Keep the other concept cards unchanged.`;
                                          void dispatchMission(convertPrompt, 'plan', {
                                            agentMode: 'video',
                                            preferredModel: activeModelDef.id,
                                            selectedCard: {
                                              cardId: card.cardId,
                                              label: card.tag,
                                              prompt: cardPrompts[card.cardId] || card.prompt,
                                              aspectRatio: card.aspectRatio,
                                            },
                                          });
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-3 py-1 text-[10.5px] font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                                      >
                                        <Sparkles className="h-3 w-3" />
                                        {v3s.rewriteVideo}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Legacy Model Upgrade Notice on Historical Boards */}
                              {migratedFromLegacy && (
                                <div className="rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-3 py-1.5 text-[10.5px] text-[#5C584F]">
                                  {studioText(locale, 'upgrade')} · {card.model} → {activeModelDef.name} ({activeResolution}{activeDuration ? ' · ' + activeDuration + 's' : ''})
                                </div>
                              )}

                              <button type="button" aria-expanded={settingsOpen}
                                onClick={() => {
                                  setSettingsCardId(settingsOpen ? null : card.cardId);
                                  if (promptOpen) setExpandedPromptCardId(null);
                                }}
                                className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-3 py-2 text-left lg:hidden">
                                <SlidersHorizontal className="size-4 shrink-0 text-[#966400]" />
                                <span className="min-w-0 flex-1">
                                  <span className="sr-only">{studioText(locale,'adjustParams')}</span>
                                  <span className="block truncate text-xs font-bold">{activeModelDef.name}</span>
                                  <span className="block text-xs text-[#666259]">
                                    {activeResolution}{isVideoCard && activeDuration ? ` · ${activeDuration}s` : ''}
                                  </span>
                                </span>
                                <span className="rounded-md bg-[#FEF08A] px-2 py-1 font-mono text-xs font-bold">{liveCredits} {ui.crUnit}</span>
                                <ChevronDown className={`size-4 shrink-0 ${settingsOpen ? 'rotate-180' : ''}`} />
                              </button>
                              {/* Unified Parameter & Live Credit Strip (Duration + Resolution + Exact Pricing Formula) */}
                              <div className={`flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFECE4] bg-[#FAF9F5] px-2.5 py-1.5 ${settingsOpen ? "flex" : "hidden lg:flex"}`}>
                                <div className="flex flex-wrap items-center gap-2">
                                  {isVideoCard && allowedDurations.length > 1 && (
                                    <div className="inline-flex flex-wrap items-center gap-1">
                                      <span className="text-[10px] font-semibold text-[#8A8579]">
                                        {v3s.lenLabel}
                                      </span>
                                      {allowedDurations.length > 6 ? (
                                        <select aria-label={v3s.lenLabel} value={activeDuration}
                                          className="rounded-md bg-white p-1 text-xs"
                                          onChange={e => {
                                            const seconds = Number(e.target.value);
                                            setCardDurations(prev => ({ ...prev, [card.cardId]: seconds }));
                                          }}>
                                          {allowedDurations.map(sec => <option key={sec} value={sec}>{sec}s</option>)}
                                        </select>
                                      ) : allowedDurations.map((sec) => (
                                        <button
                                          key={sec}
                                          type="button"
                                          onClick={() =>
                                            setCardDurations((prev) => ({
                                              ...prev,
                                              [card.cardId]: sec,
                                            }))
                                          }
                                          className={`min-h-10 min-w-10 rounded-lg px-2 py-1 font-mono text-xs lg:min-h-0 lg:min-w-0 lg:px-1.5 lg:py-0.5 lg:text-[10px] font-bold transition ${
                                            activeDuration === sec
                                              ? 'bg-[#141413] text-[#FACC15]'
                                              : 'bg-white text-[#5C584F] hover:text-[#141413]'
                                          }`}
                                        >
                                          {sec}s
                                        </button>
                                      ))}
                                    </div>
                                  )}

                                  {activeModelDef.resolutions.length > 1 && (
                                    <div className="inline-flex flex-wrap items-center gap-1">
                                      <span className="text-[10px] font-semibold text-[#8A8579]">
                                        {v3s.resLabel}
                                      </span>
                                      {activeModelDef.resolutions.map((resOpt) => (
                                        <button
                                          key={resOpt}
                                          type="button"
                                          onClick={() => {
                                            setCardResolutions((prev) => ({
                                              ...prev,
                                              [card.cardId]: resOpt,
                                            }));
                                            if (isVideoCard) {
                                              const nextAllowed =
                                                getAllowedDurationsForModel(
                                                  activeModelDef,
                                                  resOpt, attachedUrls.length, usesFrames
                                                );
                                              if (
                                                activeDuration &&
                                                nextAllowed.length > 0 &&
                                                !nextAllowed.includes(activeDuration)
                                              ) {
                                                const clamped =
                                                  nextAllowed
                                                    .filter((d) => d <= activeDuration)
                                                    .slice(-1)[0] || nextAllowed[0];
                                                setCardDurations((prev) => ({
                                                  ...prev,
                                                  [card.cardId]: clamped,
                                                }));
                                              }
                                            }
                                          }}
                                          className={`min-h-10 min-w-10 rounded-lg px-2 py-1 font-mono text-xs lg:min-h-0 lg:min-w-0 lg:px-1.5 lg:py-0.5 lg:text-[10px] font-bold transition ${
                                            activeResolution === resOpt
                                              ? 'bg-[#141413] text-[#FACC15]'
                                              : 'bg-white text-[#5C584F] hover:text-[#141413]'
                                          }`}
                                        >
                                          {resOpt}
                                        </button>
                                      ))}
                                    </div>
                                  )}

                                  {activeModelDef.resolutions.length <= 1 &&
                                    (!isVideoCard || allowedDurations.length <= 1) && (
                                      <span className="font-mono text-[10px] font-medium text-[#7A756A]">
                                        {activeResolution}
                                        {isVideoCard && activeDuration
                                          ? ` · ${activeDuration}s`
                                          : ''}
                                      </span>
                                    )}
                                </div>

                                <div className="hidden items-center gap-1.5 font-mono text-[10.5px] lg:flex">
                                  {isVideoCard && norm.flatDurationPricing ? (
                                    <span className="text-[9.5px] text-[#8A8579]">
                                      {v3s.perVideo}
                                    </span>
                                  ) : null}
                                  <span className="rounded-md bg-[#FEF9E7] px-1.5 py-0.5 font-bold text-[#9A6700]">
                                    {liveCredits} {ui.crUnit}
                                  </span>
                                </div>
                              </div>

                              {/* Compact Footer Actions */}
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <select
                                  value={activeModelDef.id}
                                  onChange={(e) => {
                                    const nextModelId = e.target.value;
                                    const prevDef = activeModelDef;
                                    const nextDef = getModelDefinition(nextModelId);
                                    setCardModels((prev) => ({
                                      ...prev,
                                      [card.cardId]: nextModelId,
                                    }));
                                    setCardResolutions((prev) => ({
                                      ...prev,
                                      [card.cardId]: resolveCardResolution(
                                        nextDef,
                                        prev[card.cardId],
                                        card.resolution
                                      ),
                                    }));
                                    if (nextDef.mediaType === 'video') {
                                      const nextDur =
                                        resolveCardDuration(
                                          nextDef,
                                          cardDurations[card.cardId],
                                          card.durationSec
                                        ) ||
                                        nextDef.defaultDurationSec ||
                                        5;
                                      setCardDurations((prev) => ({
                                        ...prev,
                                        [card.cardId]: nextDur,
                                      }));
                                    } else {
                                      setCardDurations((prev) => {
                                        if (!(card.cardId in prev)) return prev;
                                        const next = { ...prev };
                                        delete next[card.cardId];
                                        return next;
                                      });
                                      if (convertVideoCard?.cardId === card.cardId) {
                                        setConvertVideoCard(null);
                                      }
                                    }
                                    if (
                                      prevDef.mediaType === 'image' &&
                                      nextDef.mediaType === 'video'
                                    ) {
                                      setConvertVideoCard({
                                        cardId: card.cardId,
                                        prevModelId: prevDef.id,
                                        motion: 'auto',
                                      });
                                    }
                                  }}
                                  aria-label={studioText(locale, "cardModel")}
                                  className={`${settingsOpen ? "block" : "hidden lg:block"} min-h-11 w-full lg:min-h-0 lg:w-auto lg:max-w-[168px] truncate rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-2.5 py-1.5 font-mono text-base lg:text-[10.5px] font-semibold text-[#141413] focus:border-[#141413] focus:outline-none`}
                                >
                                  {paused.includes(activeModelDef.id) && (
                                    <option value={activeModelDef.id} disabled>
                                      {activeModelDef.name} (Paused)
                                    </option>
                                  )}
                                  <optgroup label={v3s.imageModelsGroup}>
                                    {imageModels.map((m) => (
                                      <option key={m.id} value={m.id}>
                                        {m.name}
                                      </option>
                                    ))}
                                  </optgroup>
                                  <optgroup label={v3s.videoModelsGroup}>
                                    {videoModels.map((m) => (
                                      <option key={m.id} value={m.id}>
                                        ▶ {m.name}
                                      </option>
                                    ))}
                                  </optgroup>
                                </select>

                                <div className="flex w-full flex-wrap items-center gap-1.5 max-lg:[&>button]:min-h-11 max-lg:[&>button]:flex-auto max-lg:[&>button]:justify-center max-lg:[&>button]:text-xs lg:w-auto">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isSelected && window.matchMedia('(min-width: 1024px)').matches) {
                                        setSelectedCard(null);
                                      } else {
                                        refineCard(card);
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                      isSelected
                                        ? 'border-[#141413] bg-[#141413] text-[#FACC15]'
                                        : 'border-[#E2DFD5] bg-white text-[#141413] hover:border-[#141413]'
                                    }`}
                                  >
                                    <MessageSquare className="h-3 w-3" />
                                    {isSelected ? ui.selected : ui.refine}
                                  </button>

                                  {!inlinePrompt && (
                                    <button
                                      type="button"
                                      aria-expanded={promptOpen}
                                      onClick={() => {
                                        setExpandedPromptCardId(promptOpen ? null : card.cardId);
                                        if (!promptOpen) setSettingsCardId(null);
                                      }}
                                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                        promptOpen
                                          ? 'border-[#141413] bg-[#FAF9F5] text-[#141413]'
                                          : 'border-[#E7E4DC] bg-white text-[#666259] hover:text-[#141413]'
                                      }`}
                                    >
                                      <SlidersHorizontal className="h-3 w-3" />
                                      {studioText(locale, 'editPrompt')}
                                    </button>
                                  )}

                                  {(renderState.status === 'completed' ||
                                    renderState.status === 'failed') && (
                                    <button
                                      type="button"
                                      onClick={() => handleRenderCard(card)}
                                      className="inline-flex items-center gap-1 rounded-xl bg-[#141413] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#2A2A26]"
                                    >
                                      {renderState.status === 'failed' ? (
                                        <RefreshCw className="h-3 w-3 text-[#FACC15]" />
                                      ) : (
                                        <Wand2 className="h-3 w-3 text-[#FACC15]" />
                                      )}
                                      {renderState.status === 'failed'
                                        ? `${v3s.retry} · ${liveCredits} ${ui.crUnit}`
                                        : `${ui.reRender} · ${liveCredits} ${ui.crUnit}`}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ============ TAB 2: STRATEGY BRIEF (BREATHABLE EDITORIAL VIEW) ============ */}
              {canvasTab === 'strategy' && (
                <div className="mx-auto max-w-4xl">
                  {!board ? (
                    <div className="flex h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-[#DFDCD2] bg-white p-8 text-center">
                      <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#CA8A04]" />
                      <p className="text-xs font-semibold text-[#5C584F]">
                        {studioText(locale, 'brief')}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="rounded-3xl border border-[#F3E1A0] bg-[#FEFCE8] p-6">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A6700]">
                          <Target className="h-4 w-4" />
                          {ui.whyConverts}
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[#4A3B0D]">
                          {board.strategyBrief.whyItWorks}
                        </p>
                        {board.strategyBrief.targetAudience && (
                          <div className="mt-3 text-xs text-[#7A5908]">
                            <strong>{ui.targetAudience} </strong>
                            {board.strategyBrief.targetAudience}
                          </div>
                        )}
                      </div>

                      {board.strategyBrief.paletteHex?.length > 0 && (
                        <div className="rounded-3xl border border-[#E6E3DA] bg-white p-5">
                          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-[#141413]">
                            <Palette className="h-4 w-4 text-[#CA8A04]" />
                            {ui.palette}
                          </div>
                          <div className="flex flex-wrap gap-2.5">
                            {board.strategyBrief.paletteHex.map((hex) => (
                              <div
                                key={hex}
                                className="inline-flex items-center gap-2 rounded-xl border border-[#E7E4DC] bg-[#FAF9F5] px-3 py-2 font-mono text-xs font-semibold text-[#141413]"
                              >
                                <span
                                  className="h-5 w-5 rounded-full border border-black/15"
                                  style={{ backgroundColor: hex }}
                                />
                                {hex}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-3xl border border-[#E6E3DA] bg-white p-6 space-y-3 text-xs">
                          <h3 className="text-sm font-bold text-[#141413]">{ui.visualFormula}</h3>
                          <div>
                            <div className="font-semibold text-[#7A756A]">{ui.subject}</div>
                            <p className="mt-0.5 leading-relaxed text-[#22211D]">
                              {board.strategyBrief.visualFormula.subject}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-[#7A756A]">{ui.composition}</div>
                            <p className="mt-0.5 leading-relaxed text-[#22211D]">
                              {board.strategyBrief.visualFormula.composition}
                            </p>
                          </div>
                          <div>
                            <div className="font-semibold text-[#7A756A]">{ui.lighting}</div>
                            <p className="mt-0.5 leading-relaxed text-[#22211D]">
                              {board.strategyBrief.visualFormula.lighting}
                            </p>
                          </div>
                          {board.strategyBrief.visualFormula.typography && (
                            <div>
                              <div className="font-semibold text-[#7A756A]">{ui.typography}</div>
                              <p className="mt-0.5 leading-relaxed text-[#22211D]">
                                {board.strategyBrief.visualFormula.typography}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="space-y-4 text-xs">
                          <div className="rounded-3xl border border-[#E6E3DA] bg-white p-6">
                            <h3 className="mb-2.5 text-sm font-bold text-[#141413]">{ui.inputs}</h3>
                            <ul className="space-y-2 leading-relaxed text-[#4E4A42]">
                              {board.strategyBrief.requiredInputs.map((x, i) => (
                                <li key={i} className="flex gap-2">
                                  <span className="text-[#CA8A04]">•</span>
                                  <span>{x}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="rounded-3xl border border-rose-200/80 bg-rose-50/70 p-6">
                            <h3 className="mb-2.5 text-sm font-bold text-rose-800">
                              {ui.pitfalls}
                            </h3>
                            <ul className="space-y-2 leading-relaxed text-rose-950/85">
                              {board.strategyBrief.pitfalls.map((x, i) => (
                                <li key={i} className="flex gap-2">
                                  <span className="text-rose-500">•</span>
                                  <span>{x}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ============ TAB 3: REFERENCES & MOODBOARD ============ */}
              {canvasTab === 'references' && (
                <div className="mx-auto max-w-5xl space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E3DA] bg-white px-5 py-3.5">
                    <div>
                      <div className="text-xs font-bold text-[#141413]">{ui.refsTitle}</div>
                      <p className="mt-0.5 text-[11px] text-[#666259]">{ui.refsSub}</p>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => refUploadInputRef.current?.click()}
                        disabled={uploading}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2A2A26] disabled:opacity-50"
                      >
                        {uploading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FACC15]" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5 text-[#FACC15]" />
                        )}
                        <span>{ui.uploadRef}</span>
                      </button>
                    </div>
                  </div>

                  {totalRefsCount === 0 ? (
                    <div className="flex h-60 flex-col items-center justify-center rounded-3xl border border-dashed border-[#DFDCD2] bg-white p-8 text-center">
                      <Layers className="mb-2 h-6 w-6 text-[#CA8A04]" />
                      <p className="text-xs font-semibold text-[#5C584F]">{ui.noRefs}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {attachedRefs.map((refItem, i) => (
                        <div
                          key={refItem.url}
                          className="group relative overflow-hidden rounded-2xl border-2 border-[#141413] bg-white"
                        >
                          <img
                            src={refItem.url}
                            alt={`Ref ${i + 1}`}
                            className="aspect-[4/3] w-full object-cover"
                          />
                          <span className="absolute left-3 top-3 rounded-full bg-[#141413] px-2.5 py-0.5 text-[10px] font-bold text-[#FACC15]">
                            {`${ui.myRef} #${i + 1}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeAttachedRef(refItem.url)}
                            className="absolute right-2.5 top-2.5 rounded-full bg-black/70 p-1.5 text-white opacity-0 transition group-hover:opacity-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <div className="flex items-center justify-between border-t border-[#EFECE4] bg-[#FAF9F5] px-3 py-2">
                            <span className="text-[10.5px] font-semibold text-[#666259]">
                              {studioText(locale, 'purpose')}
                            </span>
                            <select
                              value={refItem.role}
                              onChange={(e) =>
                                updateAttachedRefRole(
                                  refItem.url,
                                  e.target.value as ReferenceRole
                                )
                              }
                              className="rounded-lg border border-[#E2DFD5] bg-white px-2 py-0.5 text-[11px] font-bold text-[#141413] focus:border-[#141413] focus:outline-none"
                            >
                              {REFERENCE_ROLES.map((rk) => (
                                <option key={rk} value={rk}>
                                  {s2.refRoles[rk]}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))}

                      {webInspirations.map((im) => (
                        <a
                          key={im.imageUrl}
                          href={im.link || im.imageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="group relative overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white hover:border-[#141413]"
                        >
                          <img
                            src={im.imageUrl}
                            alt={im.title}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          <span className="absolute left-3 top-3 rounded-full bg-black/75 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FACC15]">
                            WEB REF
                          </span>
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3 text-white">
                            <div className="truncate text-xs font-semibold">{im.title}</div>
                          </div>
                        </a>
                      ))}

                      {kbInspirations.map((pb) => {
                        const img = pb.previewImageUrl || pb.referenceImageUrl;
                        return (
                          <Link
                            key={pb.slug}
                            href={`/playbooks/${pb.slug}`}
                            target="_blank"
                            className="group relative overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white hover:border-[#CA8A04]"
                          >
                            {img ? (
                              <PlaybookImage
                                src={img}
                                alt={pb.title}
                                loading="lazy"
                                className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="dot-grid flex aspect-[4/3] items-center justify-center p-4 font-mono text-xs text-[#666259]">
                                {pb.vertical}
                              </div>
                            )}
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-white">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="font-mono font-bold text-[#FACC15]">
                                  {pb.qualityScore} {studioText(locale, 'points')}
                                </span>
                                <ExternalLink className="h-3 w-3 opacity-80" />
                              </div>
                              <div className="mt-0.5 truncate text-xs font-semibold">
                                {isZh ? pb.titleZh || pb.title : pb.title}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Version Comparison Modal (V1 vs V2 / V3 drag slider) */}
      {compareCard && (cardVersions[compareCard.cardId] || []).length >= 2 && (
        <VersionCompareModal
          cardTitle={compareCard.title}
          versions={cardVersions[compareCard.cardId] || []}
          activeVersionNum={
            cardActiveVersion[compareCard.cardId] ||
            (cardVersions[compareCard.cardId] || []).length
          }
          onRestore={(ver) => {
            setCardActiveVersion((prev) => ({
              ...prev,
              [compareCard.cardId]: ver.version,
            }));
            setCardRenders((prev) => ({
              ...prev,
              [compareCard.cardId]: {
                ...prev[compareCard.cardId],
                status: 'completed',
                taskId: ver.taskId,
                imageUrl: ver.imageUrl,
                mediaType: ver.mediaType,
                model: ver.model,
              },
            }));
            setCardModels((prev) => ({ ...prev, [compareCard.cardId]: ver.model }));
            if (ver.prompt) {
              setCardPrompts((prev) => ({ ...prev, [compareCard.cardId]: ver.prompt }));
            }
          }}
          onClose={() => setCompareCard(null)}
        />
      )}

      {previewId && (
        <BoardPreview images={previewImages} activeId={previewId}
          onChange={setPreviewId} onRefine={refineCard} />
      )}
      {/* Free Multi-Scene FFmpeg Video Stitcher Modal */}
      {stitchModalOpen && (
        <VideoStitchModal
          boardClips={boardVideoClips}
          sessionId={sessionId}
          defaultTitle={board?.boardTitle ? `${board.boardTitle} · Full Cut` : ''}
          onClose={() => setStitchModalOpen(false)}
          onStitched={(res) => {
            showToast(
              studioText(locale, 'saved') + ' · ' + res.title + ' (' + res.totalDurationSec + 's)'
            );
          }}
        />
      )}

      {/* Subtle Toast Confirmation (e.g. saved default model) */}
      {toastNotice && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#3A3832] bg-[#141413] px-4 py-2 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
            <span>{toastNotice}</span>
          </div>
        </div>
      )}
    </div>
  );
}
