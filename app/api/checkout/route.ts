import Stripe from 'stripe'
import { createClient, createServiceClient } from '@/lib/supabase/server'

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

  const { data: currentSub, error: subFetchError } = await supabase
    .from('subscriptions')
    .select('plan, stripe_customer_id, stripe_subscription_id')
    .eq('id', user.id)
    .single()
  if (subFetchError) return Response.json({ error: 'Internal error' }, { status: 500 })

  // Block if user already has an active paid subscription
  if (currentSub?.stripe_subscription_id && currentSub?.plan !== 'free') {
    return Response.json({ error: 'Already subscribed', redirect: '/api/portal' }, { status: 409 })
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2026-03-25.dahlia' })

  // Create customer and store BEFORE session creation.
  // webhook resolveUserId falls back to stripe_customer_id lookup — it must be
  // in DB before any webhook fires (invoice.paid can arrive before checkout.session.completed).
  let customerId = currentSub?.stripe_customer_id ?? null
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email!,
      metadata: { user_id: user.id },
    })
    customerId = customer.id
    const serviceSupabase = createServiceClient()
    const { error: updateError } = await serviceSupabase
      .from('subscriptions')
      .update({ stripe_customer_id: customerId })
      .eq('id', user.id)
    if (updateError) return Response.json({ error: 'Internal error' }, { status: 500 })
  }

  const origin = new URL(request.url).origin
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: user.id,
    metadata: { user_id: user.id },
    subscription_data: {
      metadata: { user_id: user.id }, // propagated to subscription object and all its invoice events
    },
    success_url: `${origin}/app?subscribed=${plan}`,
    cancel_url: `${origin}/pricing`,
  })

  return Response.json({ url: session.url })
}
