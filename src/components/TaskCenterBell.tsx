'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  RotateCw,
} from 'lucide-react';
import { useLocale } from './LocaleProvider';
import { getSprint2Messages } from '@/lib/studio/sprint2-i18n';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';

type BackgroundTaskItem = {
  id: string;
  status: string;
  mediaType: 'image' | 'video';
  model: string;
  modelName: string;
  prompt: string;
  title: string;
  aspectRatio: string;
  resolution: string;
  durationSec?: number;
  sessionId?: string;
  costCredits: number;
  mediaUrl: string | null;
  errorMessage: string | null;
  createdAt: string;
};

export function TaskCenterBell({ authenticated }: { authenticated: boolean }) {
  const { locale } = useLocale();
  const s2 = getSprint2Messages(locale);

  const [open, setOpen] = useState(false);
  const [tasks, setTasks] = useState<BackgroundTaskItem[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchTasks = useCallback(async () => {
    if (!authenticated) return;
    try {
      const res = await fetch('/api/tasks', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setTasks(data.tasks || []);
      setActiveCount(Number(data.activeCount || 0));
    } catch {
      // ignore transient network errors
    }
  }, [authenticated]);

  // Initial fetch + event listener from Studio / Assets
  useEffect(() => {
    if (!authenticated) return;
    void fetchTasks();
    const onUpdated = () => {
      void fetchTasks();
    };
    window.addEventListener('aiiv:tasks-updated', onUpdated);
    return () => window.removeEventListener('aiiv:tasks-updated', onUpdated);
  }, [authenticated, fetchTasks]);

  // Auto-poll ONLY when active tasks are running or popover is open
  useEffect(() => {
    if (!authenticated) return;
    if (activeCount === 0 && !open) return;
    const ms = activeCount > 0 ? 4500 : 12000;
    const timer = setInterval(() => {
      void fetchTasks();
    }, ms);
    return () => clearInterval(timer);
  }, [authenticated, activeCount, open, fetchTasks]);

  // Close popover on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!authenticated) return null;

  const handleRetry = async (task: BackgroundTaskItem) => {
    setRetryingId(task.id);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: task.prompt,
          model: task.model,
          aspectRatio: task.aspectRatio,
          resolution: task.resolution,
          durationSec: task.durationSec,
          sessionId: task.sessionId,
          title: task.title,
        }),
      });
      if (res.ok) {
        await fetchTasks();
      }
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchTasks();
        }}
        aria-label={s2.tasks.title}
        title={s2.tasks.title}
        className={`relative inline-flex h-9 items-center gap-1 rounded-xl border px-2 text-xs font-semibold transition sm:h-8 sm:gap-1.5 sm:px-2.5 ${
          activeCount > 0
            ? 'border-[#CA8A04] bg-[#FEFCE8] text-[#9A6700]'
            : 'border-[#E7E4DC] bg-white text-[#141413] hover:border-[#141413]'
        }`}
      >
        {activeCount > 0 ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#CA8A04]" />
        ) : (
          <Bell className="h-3.5 w-3.5 text-[#5C584F]" />
        )}
        {activeCount > 0 && (
          <span className="font-mono text-[11px] font-bold">{activeCount}</span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white shadow-2xl sm:absolute sm:inset-auto sm:right-0 sm:top-auto sm:mt-1.5 sm:w-96">
          <div className="flex items-center justify-between border-b border-[#EFECE4] bg-[#FAF9F5] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#141413]">{s2.tasks.title}</span>
              {activeCount > 0 && (
                <span className="rounded-full bg-[#141413] px-2 py-0.5 font-mono text-[10px] font-bold text-[#FACC15]">
                  {activeCount} {s2.tasks.activeCount}
                </span>
              )}
            </div>
            <Link
              href="/assets"
              onClick={() => setOpen(false)}
              className="text-[11px] font-bold text-[#9A6700] hover:text-[#141413]"
            >
              {s2.tasks.viewAllAssets}
            </Link>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#F1EFE8]">
            {tasks.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-[#8A8579]">
                {s2.tasks.empty}
              </div>
            ) : (
              tasks.slice(0, 12).map((task) => {
                const isRunning =
                  task.status === 'pending' || task.status === 'processing';
                const isDone = task.status === 'completed';
                const isFailed = task.status === 'failed';

                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 px-3.5 py-2.5 transition hover:bg-[#FAF9F5]"
                  >
                    {/* Thumbnail or Status Box */}
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#EFECE4] bg-[#F5F3ED]">
                      {isDone && task.mediaUrl ? (
                        task.mediaType === 'video' ? (
                          <video
                            src={task.mediaUrl}
                            muted
                            playsInline
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <img
                            src={task.mediaUrl}
                            alt={task.title}
                            className="h-full w-full object-cover"
                          />
                        )
                      ) : isRunning ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#CA8A04]" />
                      ) : task.mediaType === 'video' ? (
                        <Film className="h-4 w-4 text-[#8A8579]" />
                      ) : (
                        <ImageIcon className="h-4 w-4 text-[#8A8579]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[#141413]">
                          {task.title}
                        </span>
                        {isDone && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            {s2.tasks.completed}
                          </span>
                        )}
                        {isRunning && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-[#9A6700]">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#CA8A04]" />
                            {s2.tasks.running}
                          </span>
                        )}
                        {isFailed && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-rose-600">
                            <AlertCircle className="h-3 w-3" />
                            {s2.tasks.failed}
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 font-mono text-[10px] text-[#7A756A]">
                        {task.modelName} · {task.resolution}
                        {task.durationSec ? ` · ${task.durationSec}s` : ''} ·{' '}
                        {task.costCredits} {getExtraMessages(locale).studioUi.crUnit}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {isDone && task.mediaUrl && (
                          <a
                            href={task.mediaUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#141413] underline decoration-[#D6D1C4] hover:decoration-[#141413]"
                          >
                            <ExternalLink className="h-2.5 w-2.5" />
                            <span>{getV3ExtraI18n(locale).studioExtra.previewLabel}</span>
                          </a>
                        )}
                        {task.sessionId && (
                          <Link
                            href={`/studio?session=${encodeURIComponent(task.sessionId)}`}
                            onClick={() => setOpen(false)}
                            className="text-[10.5px] font-semibold text-[#9A6700] hover:text-[#141413]"
                          >
                            {s2.tasks.openProject}
                          </Link>
                        )}
                        {isFailed && (
                          <button
                            type="button"
                            disabled={retryingId === task.id}
                            onClick={() => handleRetry(task)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <RotateCw
                              className={`h-2.5 w-2.5 ${
                                retryingId === task.id ? 'animate-spin' : ''
                              }`}
                            />
                            {s2.tasks.retry}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
