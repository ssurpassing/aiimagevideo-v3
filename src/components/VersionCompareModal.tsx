'use client';

import React, { useState } from 'react';
import { Check, MoveHorizontal, RotateCcw, X } from 'lucide-react';
import { getModelDefinition } from '@/lib/ai/model-catalog';
import { useLocale } from './LocaleProvider';
import { getSprint2Messages, type CardVersion } from '@/lib/studio/sprint2-i18n';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';

export function VersionCompareModal({
  cardTitle,
  versions,
  activeVersionNum,
  onRestore,
  onClose,
}: {
  cardTitle: string;
  versions: CardVersion[];
  activeVersionNum: number;
  onRestore: (v: CardVersion) => void;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const s2 = getSprint2Messages(locale);

  const [leftIdx, setLeftIdx] = useState(0);
  const [rightIdx, setRightIdx] = useState(Math.max(0, versions.length - 1));
  const [splitPos, setSplitPos] = useState(50);

  const leftVer = versions[leftIdx] || versions[0];
  const rightVer = versions[rightIdx] || versions[versions.length - 1];
  const bothImages =
    leftVer?.mediaType === 'image' && rightVer?.mediaType === 'image';

  if (!leftVer || !rightVer) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[#2E2D29] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE4] px-5 py-3.5">
          <div>
            <h3 className="font-display text-sm font-bold text-[#141413]">
              {s2.versions.compareTitle} · {cardTitle}
            </h3>
            <p className="text-[11px] text-[#7A756A]">{s2.versions.dragHint}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E7E4DC] p-1.5 text-[#5C584F] hover:border-[#141413] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Version Pickers */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1EFE8] bg-[#FAF9F5] px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#666259]">{s2.versions.leftVersion}:</span>
            <div className="inline-flex gap-1">
              {versions.map((v, idx) => (
                <button
                  key={v.version}
                  type="button"
                  onClick={() => setLeftIdx(idx)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                    leftIdx === idx
                      ? 'bg-[#141413] text-[#FACC15]'
                      : 'border border-[#E2DFD5] bg-white text-[#5C584F] hover:border-[#141413]'
                  }`}
                >
                  V{v.version}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#666259]">{s2.versions.rightVersion}:</span>
            <div className="inline-flex gap-1">
              {versions.map((v, idx) => (
                <button
                  key={v.version}
                  type="button"
                  onClick={() => setRightIdx(idx)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                    rightIdx === idx
                      ? 'bg-[#141413] text-[#FACC15]'
                      : 'border border-[#E2DFD5] bg-white text-[#5C584F] hover:border-[#141413]'
                  }`}
                >
                  V{v.version}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Comparison Viewport */}
        <div className="flex-1 overflow-y-auto p-5">
          {bothImages ? (
            <div className="relative mx-auto aspect-[4/3] max-h-[56vh] w-full overflow-hidden rounded-2xl border border-[#E6E3DA] bg-[#141413] select-none">
              {/* Right (After) Full Base */}
              <img
                src={rightVer.imageUrl}
                alt={`V${rightVer.version}`}
                className="h-full w-full object-contain"
                draggable={false}
              />

              {/* Left (Before) Clipped Layer */}
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
              >
                <img
                  src={leftVer.imageUrl}
                  alt={`V${leftVer.version}`}
                  className="h-full w-full object-contain"
                  draggable={false}
                />
              </div>

              {/* Corner Badges */}
              <span className="pointer-events-none absolute left-3 top-3 rounded-lg bg-black/75 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FACC15]">
                V{leftVer.version} · {getModelDefinition(leftVer.model).name}
              </span>
              <span className="pointer-events-none absolute right-3 top-3 rounded-lg bg-black/75 px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                V{rightVer.version} · {getModelDefinition(rightVer.model).name}
              </span>

              {/* Split Line & Handle */}
              <div
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#FACC15] shadow-lg"
                style={{ left: `${splitPos}%` }}
              >
                <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#141413] bg-[#FACC15] text-[#141413] shadow-xl">
                  <MoveHorizontal className="h-4 w-4" />
                </div>
              </div>

              {/* Accessible Full-Area Drag Slider */}
              <input
                type="range"
                min={0}
                max={100}
                value={splitPos}
                onChange={(e) => setSplitPos(Number(e.target.value))}
                aria-label="Compare versions slider"
                className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[leftVer, rightVer].map((v, i) => (
                <div
                  key={`${v.version}-${i}`}
                  className="overflow-hidden rounded-2xl border border-[#E6E3DA] bg-black"
                >
                  <div className="flex items-center justify-between bg-[#141413] px-3 py-2 font-mono text-[11px] font-bold text-white">
                    <span>
                      V{v.version} · {getModelDefinition(v.model).name}
                    </span>
                    <span className="text-[#FACC15]">
                      {v.resolution}
                      {v.durationSec ? ` · ${v.durationSec}s` : ''}
                    </span>
                  </div>
                  {v.mediaType === 'video' ? (
                    <video
                      src={v.imageUrl}
                      controls
                      loop
                      playsInline
                      className="aspect-video w-full object-contain"
                    />
                  ) : (
                    <img
                      src={v.imageUrl}
                      alt={`V${v.version}`}
                      className="aspect-video w-full object-contain"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Side-by-Side Spec + Restore Footer */}
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {[leftVer, rightVer].map((v, i) => {
              const isCurrent = v.version === activeVersionNum;
              return (
                <div
                  key={`meta-${v.version}-${i}`}
                  className="flex flex-col justify-between gap-2 rounded-2xl border border-[#EFECE4] bg-[#FAF9F5] p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#141413]">
                        V{v.version} · {getModelDefinition(v.model).name} ({v.resolution}
                        {v.durationSec ? ` · ${v.durationSec}s` : ''})
                      </span>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <Check className="h-3 w-3" />
                          {getV3ExtraI18n(locale).studioExtra.activeBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 font-mono text-[11px] text-[#666259]">
                      {v.prompt}
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onRestore(v);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-3 py-1.5 text-[11px] font-bold text-[#FACC15] hover:bg-[#2A2A26]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {s2.versions.restore} (V{v.version})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
