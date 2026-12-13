import type { Metadata } from 'next';
import { TopNav, type NavUserSummary } from '@/components/TopNav';
import { AssetsLibraryClient } from '@/components/AssetsLibraryClient';
import { getCurrentUser } from '@/lib/auth';
import { getUserCreditSummary } from '@/lib/billing/credits';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My Assets Library | AIImageVideo V3',
  description:
    'Browse, search, favorite, batch download, and remix all your generated AI images, 4K videos, and uploaded reference materials.',
};

export default async function AssetsPage() {
  const sessionUser = await getCurrentUser();
  let navUser: NavUserSummary = { authenticated: false };

  if (sessionUser) {
    const creditSummary = await getUserCreditSummary(sessionUser.id).catch(() => ({
      balance: 0,
      activeSubscription: null,
    }));
    navUser = {
      authenticated: true,
      name: sessionUser.name,
      email: sessionUser.email,
      isAdmin: sessionUser.isAdmin,
      balance: creditSummary.balance,
      planName: creditSummary.activeSubscription?.planName || null,
    };
  }

  return (
    <div className="min-h-screen bg-[#F7F6F1]">
      <TopNav user={navUser} />
      <AssetsLibraryClient authenticated={navUser.authenticated} />
    </div>
  );
}
