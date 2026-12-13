import { validBriefSubject } from '@/lib/seo/workflows';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { record } from '@/lib/ops/events';

const body = z.object({
  visitor: z.string().uuid(),
  kind: z.enum(['view', 'active', 'download', 'remix', 'briefOpen', 'referenceUpload', 'direct', 'plan', 'notFound']),
  subject: z
    .string()
    .max(140)
    .regex(/^[a-zA-Z0-9_./-]*$/),
  ref: z
    .string()
    .max(120)
    .regex(/^[a-zA-Z0-9.-]*$/),
  mobile: z.boolean(),
});

function getClientIp(req: Request): string {
  const raw =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0] ||
    'unknown';
  return raw.trim().slice(0, 64) || 'unknown';
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit('visit-ip:' + ip, { maxRequests: 120, windowMs: 60000 }).allowed) {
    return new Response(null, { status: 429 });
  }
  const result = body.safeParse(await req.json().catch(() => null));
  if (!result.success) return new Response(null, { status: 400 });
  const { visitor, kind, subject, ref, mobile } = result.data;
  if (kind === 'briefOpen' && !validBriefSubject(subject)) return new Response(null, { status: 400 });
  if (!checkRateLimit('visit:' + visitor, { maxRequests: 45, windowMs: 60000 }).allowed)
    return new Response(null, { status: 429 });
  const user = await getCurrentUser();
  await record(kind, subject, user?.id, { visitor, ref, mobile });
  return new Response(null, { status: 204 });
}
