import { redirect } from 'next/navigation';
import { LandingPage } from '@/components/LandingPage';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import type { PlaybookCardData } from '@/components/VisualAgentBoard';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { getAppBaseUrl } from '@/lib/db';
import { ensureFlagshipPlaybooksSeeded } from '@/lib/kb/harvester';
import { countPublishedPlaybooks, listPublishedPlaybooks } from '@/lib/kb/search';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string; playbook?: string; mission?: string }>;
}) {
  const sp = await searchParams;

  // Preserve deep links from old /?playbook=... URLs by forwarding to /studio
  if (sp.playbook) {
    redirect(`/studio?playbook=${encodeURIComponent(sp.playbook)}`);
  }
  if (sp.mission) {
    redirect(`/studio?mission=${encodeURIComponent(sp.mission)}`);
  }

  const sessionUser = await getCurrentUser();
  let navUser: NavUserSummary = { authenticated: false };
  if (sessionUser) {
    const cs = await getUserCreditSummary(sessionUser.id).catch(() => ({
      balance: 0,
      activeSubscription: null,
    }));
    navUser = {
      authenticated: true,
      name: sessionUser.name,
      email: sessionUser.email,
      isAdmin: sessionUser.isAdmin,
      balance: cs.balance,
      planName: cs.activeSubscription?.planName || null,
    };
  }

  await ensureFlagshipPlaybooksSeeded().catch(() => {});

  const [allPlaybooks, totalPlaybooksCount] = await Promise.all([
    listPublishedPlaybooks({ limit: 24 }).catch(() => []),
    countPublishedPlaybooks().catch(() => 0),
  ]);

  const toCard = (p: (typeof allPlaybooks)[number]): PlaybookCardData => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    titleZh: p.titleZh,
    summary: p.summary,
    vertical: p.vertical,
    qualityScore: p.qualityScore,
    aspectRatio: p.aspectRatio,
    previewImageUrl: p.previewImageUrl,
    referenceImageUrl: p.referenceImageUrl,
    techniquesJson: p.techniquesJson,
  });

  // Mix categories before filling the remaining slots. Published covers can also live on R2.
  const covered = allPlaybooks.filter((p) => p.previewImageUrl || p.referenceImageUrl);
  const picks = new Map<string, (typeof covered)[number]>();
  for (const item of covered) {
    if (!picks.has(item.vertical)) picks.set(item.vertical, item);
  }
  const flagshipPlaybooks = [...new Set([...picks.values(), ...covered])].slice(0, 6).map(toCard);

  const flagshipSlugs = new Set(flagshipPlaybooks.map((p) => p.slug));
  const recentPlaybooks = allPlaybooks
    .filter((p) => !flagshipSlugs.has(p.slug))
    .slice(0, 6)
    .map(toCard);

  const base = getAppBaseUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'AIImageVideo',
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Web',
    url: base,
    description:
      'AI Visual Creative Director Agent & daily-harvested Nano Banana visual playbook library. Build spatial strategy boards and render 2K commercial visuals in one click.',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  return (
    <div className="min-h-screen bg-[#F9F8F4]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <TopNav user={navUser} />
      <LandingPage
        flagshipPlaybooks={flagshipPlaybooks}
        recentPlaybooks={recentPlaybooks}
        totalPlaybooksCount={totalPlaybooksCount}
      />
    </div>
  );
}
