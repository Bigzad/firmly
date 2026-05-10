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

export type PlanUpdatePayload = {
  plan: 'starter' | 'pro'
  credits_remaining: number
  monthly_credits: number
  billing_cycle_start: string
}

export function buildPlanUpdatePayload(
  currentPlan: string | null,
  newPlanId: string,
  now: string,
): PlanUpdatePayload | null {
  const resolved = PLAN_CREDITS[newPlanId]
  if (!resolved) return null
  if (currentPlan === newPlanId) return null

  return {
    plan: resolved.plan,
    credits_remaining: resolved.credits,
    monthly_credits: resolved.credits,
    billing_cycle_start: now,
  }
}

export type NewSubscriptionPayload = {
  subscription: {
    id: string
    plan: 'starter' | 'pro'
    credits_remaining: number
    monthly_credits: number
    billing_cycle_start: string
    stripe_customer_id: string | null
  }
  ledgerDelta: number
  balanceAfter: number
}

export function buildNewSubscriptionPayload(
  userId: string,
  planId: string,
  stripeCustomerId: string | null,
  now: string,
): NewSubscriptionPayload | null {
  const resolved = PLAN_CREDITS[planId]
  if (!resolved) return null

  return {
    subscription: {
      id: userId,
      plan: resolved.plan,
      credits_remaining: resolved.credits,
      monthly_credits: resolved.credits,
      billing_cycle_start: now,
      stripe_customer_id: stripeCustomerId,
    },
    ledgerDelta: resolved.credits,
    balanceAfter: resolved.credits,
  }
}
