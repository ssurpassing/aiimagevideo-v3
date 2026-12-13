'use client';

import { useEffect, useRef } from 'react';

export type CardRenderState = {
  taskId?: string;
  status:
    | 'idle'
    | 'submitting'
    | 'processing'
    | 'completed'
    | 'failed'
    | 'requires_auth'
    | 'insufficient_credits';
  mediaType?: 'image' | 'video';
  imageUrl?: string;
  error?: string;
  model?: string;
  costCredits?: number;
};

export function CardPoller({
  taskId,
  sessionId,
  onResult,
}: {
  taskId: string;
  sessionId: string;
  onResult: (update: Partial<CardRenderState>) => void;
}) {
  const callback = useRef(onResult);
  useEffect(() => { callback.current = onResult; }, [onResult]);
  useEffect(() => {
    let delay = 2600;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/tasks/${encodeURIComponent(taskId)}?sessionId=${encodeURIComponent(sessionId)}`
        );
        if ([401, 403, 404].includes(res.status)) {
          if (active) callback.current({ status: res.status === 401 ? 'requires_auth' : 'failed', error: 'HTTP ' + res.status });
          return;
        }
        const data = await res.json();
        if (!active) return;

        if (data.status === 'completed' && (data.mediaUrls?.[0] || data.imageUrls?.[0])) {
          callback.current({
            status: 'completed',
            mediaType: data.mediaType === 'video' ? 'video' : 'image',
            imageUrl: data.mediaUrls?.[0] || data.imageUrls?.[0],
            model: data.model,
            costCredits: data.costCredits,
          });
          return;
        }
        if (data.status === 'completed' || data.status === 'failed') {
          callback.current({
            status: 'failed',
            error: data.errorMessage || 'Render failed (credits auto-refunded)',
          });
          return;
        }
      } catch {
        // retry silently
      }
      if (active) timer = setTimeout(poll, delay);
      delay = Math.min(15_000, delay * 1.25);
    };

    poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [taskId, sessionId]);

  return null;
}
