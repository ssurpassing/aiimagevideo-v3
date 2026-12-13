'use client';

import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Download, MessageSquare, X } from 'lucide-react';
import { getExtraMessages, studioText } from '@/lib/i18n/ui-extra';
import { useLocale } from './LocaleProvider';
import type { BoardConceptCard } from './VisualAgentBoard';

type Props = {
  images: { card: BoardConceptCard; url: string }[];
  activeId: string;
  onChange: (id: string | null) => void;
  onRefine: (card: BoardConceptCard) => void;
};

export function BoardPreview({ images, activeId, onChange, onRefine }: Props) {
  const { locale } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const index = images.findIndex(({ card }) => card.cardId === activeId);
  const current = images[index];

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!current) onChange(null);
  }, [current, onChange]);

  if (!current) return null;
  const shift = (delta: number) => {
    if (images.length > 1) onChange(images[(index + delta + images.length) % images.length].card.cardId);
  };
  const control = 'grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20';
  return (
    <dialog
      ref={dialog}
      aria-label={studioText(locale, 'fullscreen')}
      onCancel={() => onChange(null)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') shift(1);
        if (event.key === 'ArrowLeft') shift(-1);
      }}
      className="m-auto flex h-dvh max-h-none w-full max-w-none flex-col bg-[#111110] text-white backdrop:bg-black"
    >
      <div className="flex items-center gap-3 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          className={control}
          aria-label={studioText(locale, 'closePreview')}
          onClick={() => onChange(null)}
        >
          <X size={20} />
        </button>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold" aria-live="polite">
          {current.card.title}
        </p>
        <a
          className={control}
          aria-label={studioText(locale, 'download')}
          href={current.url}
          download
          target="_blank"
          rel="noreferrer"
        >
          <Download size={19} />
        </a>
      </div>
      <div
        className="flex min-h-0 flex-1 touch-pinch-zoom items-center justify-center"
        onClick={(event) => {
          if (event.target === event.currentTarget) onChange(null);
        }}
        onTouchStart={({ touches }) => {
          touch.current =
            touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1
              ? { x: touches[0].clientX, y: touches[0].clientY }
              : null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onTouchEnd={({ changedTouches }) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const dx = changedTouches[0].clientX - start.x;
          const dy = changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) shift(dx < 0 ? 1 : -1);
        }}
      >
        <img
          key={current.url}
          src={current.url}
          alt={current.card.title}
          draggable={false}
          className="max-h-full max-w-full object-contain"
        />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 px-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {images.length > 1 && (
          <>
            <button
              className={control}
              aria-label={studioText(locale, 'previousImage')}
              onClick={() => shift(-1)}
            >
              <ChevronLeft size={20} />
            </button>
            <span className="font-mono text-xs">
              {index + 1} / {images.length}
            </span>
            <button
              className={control}
              aria-label={studioText(locale, 'nextImage')}
              onClick={() => shift(1)}
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
        <button
          className="flex min-h-11 items-center gap-2 rounded-full bg-[#FACC15] px-4 text-sm font-bold text-black"
          onClick={() => {
            onChange(null);
            onRefine(current.card);
          }}
        >
          <MessageSquare size={16} />
          {getExtraMessages(locale).studioUi.refine}
        </button>
      </div>
    </dialog>
  );
}
