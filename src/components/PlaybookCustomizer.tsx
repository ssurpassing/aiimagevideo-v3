'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Copy, Check, Wand2, Sparkles } from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { getV3ExtraI18n } from '@/lib/i18n/v3-i18n';
import type { PlaybookVariable } from '@/lib/db/schema';

function buildStudioRemixHref(slug: string, values: Record<string, string>) {
  const filled: Record<string, string> = {};
  for (const [k, v] of Object.entries(values)) {
    if (v.trim()) filled[k] = v.trim();
  }
  const qs = new URLSearchParams();
  qs.set('playbook', slug);
  if (Object.keys(filled).length > 0) {
    qs.set('vars', JSON.stringify(filled));
  }
  return `/studio?${qs.toString()}`;
}

export function PlaybookHeroRemixButton({
  slug,
  label,
}: {
  slug: string;
  label: string;
}) {
  const [href, setHref] = useState(`/studio?playbook=${encodeURIComponent(slug)}`);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ slug: string; href: string }>).detail;
      if (detail?.slug === slug && detail.href) {
        setHref(detail.href);
      }
    };
    window.addEventListener('aiiv:playbook-remix-href', handler);
    return () => window.removeEventListener('aiiv:playbook-remix-href', handler);
  }, [slug]);

  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-xl bg-[#141413] px-5 py-3 text-xs font-bold text-white hover:bg-[#2A2A26]"
    >
      <Wand2 className="h-4 w-4 text-[#FACC15]" />
      {label}
    </Link>
  );
}

export function PlaybookCustomizer({
  slug,
  promptTemplate,
  variables,
}: {
  slug: string;
  promptTemplate: string;
  variables: PlaybookVariable[];
}) {
  const { locale } = useLocale();
  const tx = getExtraMessages(locale).explore;
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const compiled = useMemo(() => {
    let out = promptTemplate;
    for (const [k, v] of Object.entries(values)) {
      if (!v.trim()) continue;
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out
        .replace(new RegExp(`\\[${escaped}\\]`, 'gi'), v.trim())
        .replace(new RegExp(`\\{\\{?\\s*${escaped}\\s*\\}?\\}`, 'gi'), v.trim());
    }
    return out;
  }, [promptTemplate, values]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(compiled);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const studioHref = useMemo(
    () => buildStudioRemixHref(slug, values),
    [slug, values]
  );

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('aiiv:playbook-remix-href', {
        detail: { slug, href: studioHref },
      })
    );
  }, [slug, studioHref]);

  return (
    <div className="space-y-4 rounded-2xl border border-[#E7E4DC] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[#141413]">{tx.promptTitle}</h2>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFDCD2] bg-[#FAF9F5] px-3 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#141413]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? tx.copied : tx.copyPrompt}
        </button>
      </div>

      {variables.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#F3E1A0] bg-[#FEFCE8] p-3.5 sm:grid-cols-2">
          {variables.map((v) => (
            <div key={v.key}>
              <label className="mb-1 block font-mono text-[10.5px] font-bold text-[#9A6700]">
                [{v.key}] {v.label !== v.key ? `· ${v.label}` : ''}
              </label>
              <input
                value={values[v.key] || ''}
                onChange={(e) => setValues({ ...values, [v.key]: e.target.value })}
                placeholder={v.example || getV3ExtraI18n(locale).playbooksExtra.enterPlaceholder(v.label)}
                className="w-full rounded-lg border border-[#E7D69A] bg-white px-2.5 py-1.5 text-xs text-[#141413] focus:border-[#9A6700] focus:outline-none"
              />
            </div>
          ))}
        </div>
      )}

      <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-[#E7E4DC] bg-[#F5F3ED] p-4 font-mono text-xs leading-relaxed text-[#22211D]">
        {compiled}
      </pre>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#141413] p-4 text-white">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 shrink-0 text-[#FACC15]" />
          <div>
            <div className="text-xs font-bold">{tx.customizerTitle}</div>
            <div className="text-[11px] text-white/70">{tx.customizerSub}</div>
          </div>
        </div>
        <Link
          href={studioHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 py-2 text-xs font-bold text-[#141413] hover:bg-[#FDE047]"
        >
          <Wand2 className="h-3.5 w-3.5" />
          {tx.customizerCta}
        </Link>
      </div>
    </div>
  );
}
