import { getCurrentUser, type SessionUser } from '@/lib/auth';

export type AdminAccessResult = {
  allowed: boolean;
  isLocalBypass: boolean;
  user: SessionUser | null;
};

/**
 * Verifies admin authorization strictly from the authenticated DB role.
 * Never trusts spoofable Host headers in production.
 */
export async function checkAdminAccess(_req?: Request): Promise<AdminAccessResult> {
  const user = await getCurrentUser();
  if (user?.isAdmin) {
    return { allowed: true, isLocalBypass: false, user };
  }

  if (
    process.env.NODE_ENV === 'development' &&
    process.env.ALLOW_LOCAL_ADMIN_BYPASS === '1'
  ) {
    return { allowed: true, isLocalBypass: true, user };
  }

  return { allowed: false, isLocalBypass: false, user };
}

export function maskSecret(val?: string | null): string {
  if (!val) return '';
  const clean = val.trim();
  if (!clean) return '';
  if (clean.length <= 10) return '••••••••';
  return `${clean.slice(0, 6)}••••••${clean.slice(-4)}`;
}
