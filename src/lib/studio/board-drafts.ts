import type { AgentMode } from '@/components/AgentComposer';
import type { AttachedReference, CardVersion, WorkflowMode } from './sprint2-i18n';

export type BoardLocalSnapshot = {
  draftInput: string;
  workflowMode?: WorkflowMode;
  agentMode?: AgentMode;
  preferredModel?: string;
  preferredRatio?: string;
  convertVideoCard?: ConvertVideoDraft | null;
  cardModels: Record<string, string>;
  cardPrompts: Record<string, string>;
  cardResolutions: Record<string, string>;
  cardDurations: Record<string, number>;
  attachedUrls?: string[];
  attachedRefs?: AttachedReference[];
  cardVersions?: Record<string, CardVersion[]>;
  cardActiveVersion?: Record<string, number>;
  updatedAt: number;
};

export type EmptyComposerDraft = {
  text: string;
  workflowMode?: WorkflowMode;
  agentMode?: AgentMode;
  preferredModel?: string;
  preferredRatio?: string;
  attachedRefs?: AttachedReference[];
};

export type ConvertVideoDraft = {
  cardId: string;
  prevModelId: string;
  motion: 'push' | 'orbit' | 'auto';
};

const BOARD_SNAPSHOTS_KEY = 'aiiv_v3_board_snapshots_v1';
const EMPTY_DRAFT_KEY = 'aiiv_v3_empty_draft_v1';
const ACTIVE_SESSION_STORAGE_KEY = 'aiiv_v3_active_session_v1';

export function readActiveTabSessionId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeActiveTabSessionId(id: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!id) window.sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    else window.sessionStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export type ServerBoardTask = {
  title?: string;
  aspectRatio?: string;
  id: string;
  status: string;
  cardId: string;
  mediaType: 'image' | 'video';
  model: string;
  resolution?: string;
  durationSec?: number;
  prompt: string;
  costCredits?: number;
  mediaUrl?: string | null;
  errorMessage?: string | null;
  createdAt: string;
};

export function readBoardSnapshots(): Record<string, BoardLocalSnapshot> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(BOARD_SNAPSHOTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeBoardSnapshot(sid: string, snap: BoardLocalSnapshot) {
  if (typeof window === 'undefined' || !sid) return;
  try {
    const all = readBoardSnapshots();
    all[sid] = snap;
    const entries = Object.entries(all).sort(
      (a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0)
    );
    const trimmed = Object.fromEntries(entries.slice(0, 30));
    window.localStorage.setItem(BOARD_SNAPSHOTS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

export function deleteBoardSnapshot(sid: string) {
  if (typeof window === 'undefined' || !sid) return;
  try {
    const all = readBoardSnapshots();
    if (sid in all) {
      delete all[sid];
      window.localStorage.setItem(BOARD_SNAPSHOTS_KEY, JSON.stringify(all));
    }
  } catch {
    // ignore
  }
}

export function readEmptyDraft(): EmptyComposerDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(EMPTY_DRAFT_KEY);
    if (!raw) return null;
    if (raw.trim().startsWith('{')) {
      const parsed = JSON.parse(raw) as EmptyComposerDraft;
      return parsed && typeof parsed === 'object' ? parsed : null;
    }
    return { text: raw };
  } catch {
    return null;
  }
}

export function writeEmptyDraft(draft: EmptyComposerDraft | null) {
  if (typeof window === 'undefined') return;
  try {
    const hasContent =
      Boolean(draft?.text?.trim()) ||
      Boolean(draft?.attachedRefs && draft.attachedRefs.length > 0) ||
      draft?.workflowMode === 'direct' ||
      draft?.agentMode === 'video' ||
      (draft?.preferredModel && draft.preferredModel !== 'nano-banana-3') ||
      (draft?.preferredRatio && draft.preferredRatio !== 'Auto');
    if (draft && hasContent) {
      window.localStorage.setItem(EMPTY_DRAFT_KEY, JSON.stringify(draft));
    } else {
      window.localStorage.removeItem(EMPTY_DRAFT_KEY);
    }
  } catch {
    // ignore
  }
}
