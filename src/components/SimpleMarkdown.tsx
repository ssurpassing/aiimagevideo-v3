'use client';

import React from 'react';

function renderInline(line: string, dark: boolean) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong
          key={idx}
          className={dark ? 'font-bold text-[#FACC15]' : 'font-bold text-[#141413]'}
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className={`rounded px-1 py-0.5 font-mono text-[10.5px] ${
            dark ? 'bg-white/10 text-[#FDE047]' : 'bg-[#F2EFE8] text-[#141413]'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function SimpleMarkdown({
  content,
  dark = false,
}: {
  content: string;
  dark?: boolean;
}) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-xs leading-relaxed">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4
              key={i}
              className={`pt-1.5 font-display text-xs font-bold ${
                dark ? 'text-[#FACC15]' : 'text-[#141413]'
              }`}
            >
              {renderInline(line.slice(4), dark)}
            </h4>
          );
        }
        if (line.startsWith('## ') || line.startsWith('# ')) {
          const txt = line.replace(/^#{1,3}\s+/, '');
          return (
            <h3
              key={i}
              className={`pt-2 font-display text-[13px] font-bold ${
                dark ? 'text-white' : 'text-[#141413]'
              }`}
            >
              {renderInline(txt, dark)}
            </h3>
          );
        }
        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className={dark ? 'text-[#FACC15]' : 'text-[#CA8A04]'}>•</span>
              <span className="flex-1">{renderInline(line.replace(/^[-*•]\s+/, ''), dark)}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(line)) {
          const m = line.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className={`font-mono font-bold ${dark ? 'text-[#FACC15]' : 'text-[#9A6700]'}`}>
                {m?.[1]}
              </span>
              <span className="flex-1">{renderInline(m?.[2] || line, dark)}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line, dark)}</p>;
      })}
    </div>
  );
}
