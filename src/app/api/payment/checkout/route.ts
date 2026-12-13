import { getCurrentUser } from '@/lib/auth';
import { createSubscriptionCheckout } from '@/lib/billing/stripe';

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: 'Please sign in first' }, { status: 401 });
  }
  try {
    const body = (await req.json()) as { planId?: string };
    const result = await createSubscriptionCheckout({
      userId: user.id,
      userEmail: user.email,
      planId: body.planId || 'standard-monthly',
    });
    return Response.json(result);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Checkout failed' },
      { status: 500 }
    );
  }
}
