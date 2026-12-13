import { getModelDefinition } from '@/lib/ai/model-catalog';

export type UserModelPrefs = {
  imageModel: string;
  videoModel: string;
};

const USER_MODEL_PREFS_KEY = 'aiiv_v3_user_model_prefs_v1';

export const DEFAULT_USER_MODEL_PREFS: UserModelPrefs = {
  imageModel: 'nano-banana-3',
  videoModel: 'veo-3-1',
};

export function readUserModelPrefs(): UserModelPrefs {
  if (typeof window === 'undefined') return DEFAULT_USER_MODEL_PREFS;
  try {
    const raw = window.localStorage.getItem(USER_MODEL_PREFS_KEY);
    if (!raw) return DEFAULT_USER_MODEL_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserModelPrefs>;
    const imgDef = getModelDefinition(parsed.imageModel || DEFAULT_USER_MODEL_PREFS.imageModel);
    const vidDef = getModelDefinition(parsed.videoModel || DEFAULT_USER_MODEL_PREFS.videoModel);
    return {
      imageModel: imgDef.mediaType === 'image' ? imgDef.id : DEFAULT_USER_MODEL_PREFS.imageModel,
      videoModel: vidDef.mediaType === 'video' ? vidDef.id : DEFAULT_USER_MODEL_PREFS.videoModel,
    };
  } catch {
    return DEFAULT_USER_MODEL_PREFS;
  }
}

export function writeUserModelPrefs(prefs: UserModelPrefs) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(USER_MODEL_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
