// Pure functions for subscription plan logic.
// Extracted to be independently testable without Supabase or Stripe.

export const PLAN_CREDITS: Record<string, { credits: number; plan: 'starter' | 'pro' }> = {
  starter: { credits: 40, plan: 'starter' },
  pro: { credits: 150, plan: 'pro' },
}

export function resolvePlanFromPriceId(priceId: string): 'starter' | 'pro' | null {
  if (priceId === process.env.STRIPE_STARTER_PRICE_ID) return 'starter'
  if (priceId === process.env.STRIPE_PRO_PRICE_ID) return 'pro'
  return null
}
