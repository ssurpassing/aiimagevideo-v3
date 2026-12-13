import { record } from '@/lib/ops/events';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { headers } from 'next/headers';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import crypto from 'crypto';
import { getAppBaseUrl, getDb, getRuntimeConfigs } from '@/lib/db';
import * as schema from '@/lib/db/schema';

function country(headers?: Headers) {
  const code = headers?.get('cf-ipcountry');
  return code && /^[A-Z]{2}$/.test(code) && code !== 'XX' ? code : null;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.BETTER_AUTH_SECRET || '';
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET environment variable must be configured in production');
  }
  return 'dev-local-only-secret-do-not-use-in-prod';
}

export async function getAuth() {
  const configs = await getRuntimeConfigs();
  const appUrl = getAppBaseUrl();
  const trustedOrigins = Array.from(
    new Set([
      appUrl,
      appUrl.replace('://', '://www.'),
      appUrl.replace('://www.', '://'),
      'https://aiimagevideo.io',
      'https://www.aiimagevideo.io',
      'https://v3.aiimagevideo.io',
      ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:3005'] : []),
    ]),
  );

  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
  if (configs.google_client_id && configs.google_client_secret) {
    socialProviders.google = {
      clientId: configs.google_client_id,
      clientSecret: configs.google_client_secret,
    };
  }

  return betterAuth({
    appName: 'AIImageVideo',
    baseURL: appUrl,
    secret: getAuthSecret(),
    trustedOrigins,
    database: drizzleAdapter(getDb(), {
      provider: 'pg',
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    databaseHooks: {
      user: {
        create: {
          after: async (user, ctx) => {
            const ref = ctx?.getCookie?.('aiiv_ref') || '';
            await record('registration', /^[a-z0-9.-]{1,160}$/i.test(ref) ? ref : '', user.id, {
              country: country(ctx?.headers ?? ctx?.request?.headers),
            });
          },
        },
      },
      session: {
        create: {
          after: async (session, ctx) => {
            const path = ctx?.path || '';
            const method = path.startsWith('/callback/')
              ? 'google'
              : ['/sign-in/email', '/sign-up/email'].includes(path)
                ? 'credential'
                : '';
            const device = !session.userAgent
              ? null
              : /mobile|android|ipad/i.test(session.userAgent)
                ? 'mobile'
                : 'desktop';
            await record('login', method, session.userId, {
              sid: session.id,
              device,
              country: country(ctx?.headers ?? ctx?.request?.headers),
            });
          },
        },
      },
    },
    advanced: {
      database: {
        generateId: () => crypto.randomUUID(),
      },
    },
    emailAndPassword: {
      enabled: true,
    },
    socialProviders,
    logger: {
      disabled: true,
    },
  });
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  image?: string | null;
  isAdmin: boolean;
};

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const hdrs = await headers();
    const cookieHeader = hdrs.get('cookie') || '';
    if (!cookieHeader.includes('session_token')) {
      return null;
    }

    const auth = await getAuth();
    const res = await auth.api.getSession({ headers: hdrs });
    if (!res?.user) return null;

    const db = getDb();
    const cfg = await getRuntimeConfigs();
    if (cfg['ops_suspend_' + res.user.id] === '1') return null;
    const now = new Date();
    const roles = await db
      .select({ name: schema.role.name, status: schema.role.status })
      .from(schema.userRole)
      .innerJoin(schema.role, eq(schema.userRole.roleId, schema.role.id))
      .where(
        and(
          eq(schema.userRole.userId, res.user.id),
          or(isNull(schema.userRole.expiresAt), gt(schema.userRole.expiresAt, now)),
        ),
      );

    const isAdmin = roles.some(
      (r) => (r.name === 'admin' || r.name === 'super_admin') && (!r.status || r.status === 'active'),
    );

    return {
      id: res.user.id,
      name: res.user.name,
      email: res.user.email,
      emailVerified: Boolean(res.user.emailVerified),
      image: res.user.image,
      isAdmin,
    };
  } catch {
    return null;
  }
}
