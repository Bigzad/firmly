import Stripe from 'stripe'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { PLAN_CREDITS } from '@/lib/subscription'

export async function POST(request: Request): Promise<Response> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  let body: { plan?: string }
  try { body = await request.json() }
  catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const { plan } = body
  if (plan !== 'starter' && plan !== 'pro') {
    return Response.json({ error: 'Invalid plan' }, { status: 400 })
  }

  const priceId = plan === 'starter'
    ? process.env.STRIPE_STARTER_PRICE_ID
    : process.env.STRIPE_PRO_PRICE_ID
  if (!priceId || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: 'Stripe not configured' }, { status: 500 })
  }

  const { data: currentSub } = await supabase
    .from('subscriptions')
    .select('plan, stripe_subscription_id')
    .eq('id', user.id)
    .single()

  if (!currentSub?.stripe_subscription_id) {
    return Response.json({ error: 'No active subscription to upgrade' }, { status: 400 })
  }

  if (currentSub.plan === plan) {
    return Response.json({ error: 'Already on this plan' }, { status: 409 })
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2026-03-25.dahlia' })

  // Fetch the current subscription to get the item id
  const subscription = await stripe.subscriptions.retrieve(currentSub.stripe_subscription_id)
  const item = subscription.items.data[0]
  if (!item) return Response.json({ error: 'Subscription item not found' }, { status: 500 })

  // Upgrade in place — Stripe prorates immediately
  await stripe.subscriptions.update(currentSub.stripe_subscription_id, {
    items: [{ id: item.id, price: priceId }],
    proration_behavior: 'always_invoice',
  })

  // Top up credits by the difference between plans — don't reset to full allocation
  const { data: currentSubCredits } = await supabase
    .from('subscriptions')
    .select('credits_remaining, plan')
    .eq('id', user.id)
    .single()

  const oldCredits = PLAN_CREDITS[currentSubCredits?.plan ?? 'starter']?.credits ?? 0
  const newCredits = PLAN_CREDITS[plan]?.credits ?? 0
  const topUp = Math.max(0, newCredits - oldCredits)
  const updatedBalance = (currentSubCredits?.credits_remaining ?? 0) + topUp

  const serviceSupabase = createServiceClient()
  await serviceSupabase
    .from('subscriptions')
    .update({
      plan,
      credits_remaining: updatedBalance,
    })
    .eq('id', user.id)

  return Response.json({ success: true })
}
