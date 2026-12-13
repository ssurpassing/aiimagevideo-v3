import { getServerLocale } from '@/lib/i18n/server';
import { studioText } from '@/lib/i18n/ui-extra';
import { isWorkflow, workflows } from '@/lib/seo/workflows';
import type { Metadata } from 'next';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import {
  VisualAgentBoard,
  type PlaybookCardData,
} from '@/components/VisualAgentBoard';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';
import { ensureFlagshipPlaybooksSeeded } from '@/lib/kb/harvester';
import {
  countPublishedPlaybooks,
  getPlaybookBySlug,
  listPublishedPlaybooks,
} from '@/lib/kb/search';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Visual Project Board Studio',
  description:
    'Autonomous Visual Creative Director workspace: research daily Nano Banana playbooks, generate a Strategy Tear-Sheet and 3 art directions, and render 2K visuals in one click.',
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{
    playbook?: string;
    brief?: string;
    mission?: string;
    vars?: string;
    session?: string;
    ref?: string;
    mode?: string;
    model?: string;
    workflow?: string;
    new?: string;
  }>;
}) {
  const sp = await searchParams;
  const preset = isWorkflow(sp.brief) && !sp.mission && !sp.playbook && !sp.session
    ? workflows[sp.brief] : undefined;
  const draft = preset ? studioText(sp.brief === 'es/grok-ai-generator' ? 'es' : await getServerLocale(), preset.prompt) : '';
  const signInHref = preset ? '/sign-in?next=' + encodeURIComponent('/studio?brief=' + sp.brief) : undefined;
  let initialRemixVars: Record<string, string> | null = null;
  if (sp.vars) {
    try {
      const parsed = JSON.parse(sp.vars) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        const clean: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            clean[k] = v.trim().slice(0, 160);
          }
        }
        if (Object.keys(clean).length > 0) initialRemixVars = clean;
      }
    } catch {
      // ignore malformed vars param
    }
  }

  await ensureFlagshipPlaybooksSeeded().catch(() => {});

  const [sessionUser, playbooks, activePb, totalPlaybooksCount] = await Promise.all([
    getCurrentUser(),
    listPublishedPlaybooks({ limit: 8 }).catch(() => []),
    sp.playbook
      ? getPlaybookBySlug(sp.playbook).catch(() => null)
      : Promise.resolve(null),
    countPublishedPlaybooks().catch(() => 0),
  ]);

  let navUser: NavUserSummary = { authenticated: false };
  if (sessionUser) {
    const creditSummary = await getUserCreditSummary(sessionUser.id).catch(
      () => ({
        balance: 0,
        activeSubscription: null,
      })
    );
    navUser = {
      authenticated: true,
      name: sessionUser.name,
      email: sessionUser.email,
      isAdmin: sessionUser.isAdmin,
      balance: creditSummary.balance,
      planName: creditSummary.activeSubscription?.planName || null,
    };
  }

  const toCard = (p: (typeof playbooks)[number]): PlaybookCardData => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    titleZh: p.titleZh,
    summary: p.summary,
    vertical: p.vertical,
    mediaType: p.mediaType === 'video' ? 'video' : 'image',
    modelFamily: p.modelFamily,
    qualityScore: p.qualityScore,
    aspectRatio: p.aspectRatio,
    previewImageUrl: p.previewImageUrl,
    referenceImageUrl: p.referenceImageUrl,
    techniquesJson: p.techniquesJson,
  });

  return (
    <div className="min-h-screen bg-[#F7F6F1]">
      <TopNav signInHref={signInHref} user={navUser} />
      <VisualAgentBoard
        user={navUser}
        initialPlaybooks={playbooks.map(toCard)}
        totalPlaybooksCount={totalPlaybooksCount}
        activePlaybook={activePb ? toCard(activePb) : null}
        initialMission={sp.mission || ''}
        initialRemixVars={initialRemixVars}
        initialSessionId={sp.session || undefined}
        initialRefUrl={
          sp.ref && sp.ref.startsWith('http') ? sp.ref : undefined
        }
        initialMode={sp.mode === 'video' || sp.mode === 'image' ? sp.mode : undefined}
        signInHref={signInHref}
        initialDraft={draft}
        initialModelId={preset?.model || sp.model || undefined}
        initialWorkflowMode={sp.workflow === 'direct' ? 'direct' : undefined}
        startFresh={sp.new === '1'}
      />
    </div>
  );
}
