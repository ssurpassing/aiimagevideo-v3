'use client';

import { briefSubject, isWorkflow } from '@/lib/seo/workflows';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

export function track(kind: string, subject = '') {
  if (navigator.doNotTrack === '1' || location.pathname.startsWith('/admin')) return;
  try {
    const visitor = sessionStorage.getItem('v3_visit') || crypto.randomUUID();
    sessionStorage.setItem('v3_visit', visitor);
    const ref = document.referrer && new URL(document.referrer).hostname;
    if (kind === 'view' && !document.cookie.includes('aiiv_ref=')) {
      const source = ref && ref !== location.hostname ? ref : 'directVisit';
      document.cookie = `aiiv_ref=${source}; Max-Age=1800; Path=/; SameSite=Lax; Secure`;
    }
    void fetch('/api/usage', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,
        subject,
        visitor,
        ref: ref === location.hostname ? '' : ref,
        mobile: matchMedia('(max-width: 767px)').matches,
      }),
    }).catch(() => {});
  } catch {
    /* Analytics must not interrupt a session. */
  }
}

export function UsageEvents() {
  const path = usePathname();
  const params = useSearchParams();
  useEffect(() => {
    if (!path || path.startsWith('/admin')) return;
    track('view', path);
    const brief = params.get('brief');
    if (path === '/studio' && isWorkflow(brief) && !params.get('mission') && !params.get('playbook') && !params.get('session')) {
      track('briefOpen', briefSubject(brief, params.get('shot')));
    }
    if (path === '/studio' && params.get('playbook')) track('remix', params.get('playbook')!);
    const timer = setInterval(() => {
      if (!document.hidden && document.hasFocus()) track('active', path);
    }, 120000);
    const download = (e: MouseEvent) => {
      if ((e.target as Element)?.closest?.('a[download]')) track('download', path);
    };
    document.addEventListener('click', download);
    return () => {
      clearInterval(timer);
      document.removeEventListener('click', download);
    };
  }, [path, params]);
  return null;
}
