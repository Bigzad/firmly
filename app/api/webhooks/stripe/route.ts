import Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createServiceClient } from '@/lib/supabase/server'
import { resolvePlanFromPriceId, PLAN_CREDITS } from '@/lib/subscription'

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text()
  const signature = request.headers.get('stripe-signature')
  if (!signature || !process.env.STRIPE_WEBHOOK_SECRET || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: 'Missing signature or config' }, { status: 400 })
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2026-03-25.dahlia' })
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET)
  } catch {
    return Response.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const supabase = createServiceClient()
  const objectId = (event.data.object as { id: string }).id
  const now = new Date().toISOString()

  // ── PHASE 1: Claim the event ──────────────────────────────────────────────
  const { error: insertError } = await supabase
    .from('stripe_events')
    .insert({
      stripe_event_id: event.id,
      event_type: event.type,
      object_id: objectId,
      status: 'processing',
      processing_started_at: now,
    })

  if (insertError) {
    if (insertError.code !== '23505') {
      console.error('[webhook] stripe_events insert failed:', event.id, insertError)
      return Response.json({ error: 'Internal error' }, { status: 500 })
    }

    const { data: existing, error: fetchError } = await supabase
      .from('stripe_events')
      .select('status, processing_started_at')
      .eq('stripe_event_id', event.id)
      .single()

    if (fetchError || !existing) {
      return Response.json({ error: 'Internal error' }, { status: 500 })
    }

    if (existing.status === 'processed') {
      return Response.json({ received: true })
    }

    if (existing.status === 'processing') {
      const ageMs = Date.now() - new Date(existing.processing_started_at).getTime()
      if (ageMs < 5 * 60 * 1000) {
        // Fresh — another live instance is processing. Return 500 so Stripe retries after backoff.
        // Do NOT return 200 — that stops retries and could lose the event if the live instance fails.
        return Response.json({ error: 'Event being processed' }, { status: 500 })
      }
      // Stale (> 5 min) — crashed without marking status. Full optimistic lock reclaim:
      // matching both status AND old timestamp prevents two concurrent reclaimers.
      const { error: reclaimError, count } = await supabase
        .from('stripe_events')
        .update(
          { status: 'processing', processing_started_at: now, last_error: null },
          { count: 'exact' },
        )
        .eq('stripe_event_id', event.id)
        .eq('status', 'processing')
        .eq('processing_started_at', existing.processing_started_at)
      if (reclaimError) return Response.json({ error: 'Internal error' }, { status: 500 })
      if (count === 0) return Response.json({ error: 'Reclaim lost' }, { status: 500 })
    }

    if (existing.status === 'failed') {
      const { error: reclaimError, count } = await supabase
        .from('stripe_events')
        .update(
          { status: 'processing', processing_started_at: now, last_error: null },
          { count: 'exact' },
        )
        .eq('stripe_event_id', event.id)
        .eq('status', 'failed')
      if (reclaimError) return Response.json({ error: 'Internal error' }, { status: 500 })
      if (count === 0) return Response.json({ error: 'Reclaim lost' }, { status: 500 })
    }
  }

  // ── PHASE 2: Cross-event-ID invoice dedup (invoice.paid only) ────────────
  // Reduces race window before the DB-level unique index enforces single-winner.
  if (event.type === 'invoice.paid') {
    const { data: alreadyProcessed, error: dedupFetchError } = await supabase
      .from('stripe_events')
      .select('stripe_event_id')
      .eq('object_id', objectId)
      .eq('event_type', 'invoice.paid')
      .eq('status', 'processed')
      .neq('stripe_event_id', event.id)
      .maybeSingle()

    if (dedupFetchError) return Response.json({ error: 'Internal error' }, { status: 500 })

    if (alreadyProcessed) {
      const { error: markErr } = await supabase
        .from('stripe_events')
        .update({ status: 'processed', processed_at: now })
        .eq('stripe_event_id', event.id)
      if (markErr) {
        console.error('[webhook] phase-2 dedup mark-processed failed:', event.id, markErr)
        return Response.json({ error: 'Internal error' }, { status: 500 })
      }
      return Response.json({ received: true })
    }
  }

  // ── DISPATCH ──────────────────────────────────────────────────────────────
  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session, supabase)
        break
      case 'invoice.paid':
        await handleInvoicePaid(event.data.object as Stripe.Invoice, supabase, stripe)
        break
      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice, supabase)
        break
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription, supabase)
        break
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription, supabase)
        break
    }

    // Mark as successfully processed.
    // For invoice.paid: the unique index on stripe_events enforces single-winner.
    const { error: markError } = await supabase
      .from('stripe_events')
      .update({ status: 'processed', processed_at: now })
      .eq('stripe_event_id', event.id)

    if (markError) {
      if (markError.code === '23505' && event.type === 'invoice.paid') {
        // Another concurrent handler already won this invoice.
        // subscriptions writes are idempotent (SET); credits_ledger was protected by its
        // own unique index (23505 treated as success in handler). Return 200.
        return Response.json({ received: true })
      }
      throw markError
    }

    return Response.json({ received: true })

  } catch (err) {
    console.error('[webhook] handler error:', event.type, event.id, err)
    await supabase
      .from('stripe_events')
      .update({ status: 'failed', last_error: String(err) })
      .eq('stripe_event_id', event.id)
    return Response.json({ error: 'Handler failed' }, { status: 500 })
  }
}

// ── resolveUserId ──────────────────────────────────────────────────────────
// Throws on failure — routes to outer catch → status='failed' → 500 → Stripe retries.
async function resolveUserId(
  candidates: Array<string | null | undefined>,
  customerId: string | Stripe.Customer | Stripe.DeletedCustomer | null,
  supabase: SupabaseClient,
): Promise<string> {
  for (const c of candidates) {
    if (c) return c
  }
  const cid = typeof customerId === 'string'
    ? (customerId.trim() || null)
    : ((customerId as { id?: string })?.id?.trim() || null)
  if (!cid) throw new Error('Cannot resolve user: no metadata candidates and no customer ID')

  const { data, error } = await supabase
    .from('subscriptions')
    .select('id')
    .eq('stripe_customer_id', cid)
    .single()
  if (error || !data) {
    throw new Error(`Cannot resolve user for customer ${cid}: ${error?.message ?? 'not found'}`)
  }
  return data.id
}

// ── handleCheckoutCompleted ────────────────────────────────────────────────
// Bookkeeping only: links Stripe IDs to the user row. Zero credit logic.
async function handleCheckoutCompleted(
  session: Stripe.Checkout.Session,
  supabase: SupabaseClient,
) {
  const userId = await resolveUserId(
    [session.metadata?.user_id, session.client_reference_id],
    session.customer,
    supabase,
  )
  const { error } = await supabase
    .from('subscriptions')
    .update({
      stripe_customer_id: typeof session.customer === 'string' ? session.customer : null,
      stripe_subscription_id: typeof session.subscription === 'string' ? session.subscription : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
  if (error) throw error
}

// ── handleInvoicePaid ──────────────────────────────────────────────────────
// Sole source of credit grants. Handles activation, renewals, and plan-change billing.
async function handleInvoicePaid(
  invoice: Stripe.Invoice,
  supabase: SupabaseClient,
  stripe: Stripe,
) {
  if (invoice.amount_paid === 0) return // valid no-op: trial or $0 promo

  // Stripe v22 removed `subscription_details` from the public Invoice type, but the field
  // is still present at runtime (it's just been moved out of the default types).
  // Cast through Record to reach it without losing type safety on the rest of the object.
  const subDetails = (invoice as unknown as Record<string, unknown>).subscription_details as
    { metadata?: { user_id?: string } } | undefined

  const userId = await resolveUserId(
    [subDetails?.metadata?.user_id],
    invoice.customer,
    supabase,
  )

  // Extract price ID — supports both legacy (l.price.id) and dahlia API (l.pricing.price_details.price)
  let priceId: string | null = null

  for (const line of invoice.lines.data) {
    // Dahlia API: pricing.price_details.price
    const newStyle = (line as unknown as Record<string, unknown>).pricing as
      { price_details?: { price?: string } } | undefined
    if (newStyle?.price_details?.price) {
      priceId = newStyle.price_details.price
      break
    }
    // Legacy API: price.id (also removed from public type in v22 but present at runtime)
    const legacyPrice = (line as unknown as Record<string, unknown>).price as
      { id?: string } | undefined
    if (legacyPrice?.id) {
      priceId = legacyPrice.id
      break
    }
  }

  const planId = priceId ? resolvePlanFromPriceId(priceId) : null
  if (!planId) {
    console.warn('[webhook] invoice.paid: unrecognized price, skipping:', priceId, invoice.id)
    return // permanent no-op — Stripe retry will not help
  }

  const pkg = PLAN_CREDITS[planId]
  const operation =
    invoice.billing_reason === 'subscription_create' ? 'subscription_activation'
    : invoice.billing_reason === 'subscription_update' ? 'plan_changed'
    : 'subscription_renewal'

  const { data: currentSub, error: fetchError } = await supabase
    .from('subscriptions')
    .select('credits_remaining')
    .eq('id', userId)
    .single()
  if (fetchError) throw fetchError

  const newBalance = pkg.credits // SET to plan quota — never additive
  const delta = newBalance - (currentSub?.credits_remaining ?? 0)
  const now = new Date().toISOString()

  const [subResult, ledgerResult, eventResult] = await Promise.all([
    supabase.from('subscriptions').update({
      plan: pkg.plan,
      credits_remaining: newBalance,
      monthly_credits: pkg.credits,
      billing_cycle_start: now,
      payment_past_due: false,
      stripe_subscription_status: 'active',
      updated_at: now,
    }).eq('id', userId),
    supabase.from('credits_ledger').insert({
      user_id: userId,
      delta,
      operation,
      external_reference_id: invoice.id,
      balance_after: newBalance,
    }),
    supabase.from('events').insert({
      user_id: userId,
      event_name: operation,
      properties: { plan: planId, credits: newBalance, invoice_id: invoice.id },
    }),
  ])
  if (subResult.error) throw subResult.error
  // 23505 on ledger = already inserted on a previous attempt — treat as success
  if (ledgerResult.error && ledgerResult.error.code !== '23505') throw ledgerResult.error
  // events is best-effort analytics — 23505 also accepted
  if (eventResult.error && eventResult.error.code !== '23505') throw eventResult.error
}

// ── handleInvoicePaymentFailed ─────────────────────────────────────────────
// Flags the account as past due. Stripe dunning retries automatically.
async function handleInvoicePaymentFailed(
  invoice: Stripe.Invoice,
  supabase: SupabaseClient,
) {
  if (invoice.amount_due === 0) return

  // See note in handleInvoicePaid — subscription_details is runtime-present but removed from v22 types.
  const subDetails = (invoice as unknown as Record<string, unknown>).subscription_details as
    { metadata?: { user_id?: string } } | undefined

  const userId = await resolveUserId(
    [subDetails?.metadata?.user_id],
    invoice.customer,
    supabase,
  )
  const { error } = await supabase
    .from('subscriptions')
    .update({
      payment_past_due: true,
      stripe_subscription_status: 'past_due',
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
  if (error) throw error
}

// ── handleSubscriptionUpdated ──────────────────────────────────────────────
// Syncs Stripe subscription status + ID only.
// Plan and credits are NOT touched here — finalized exclusively by invoice.paid.
async function handleSubscriptionUpdated(
  sub: Stripe.Subscription,
  supabase: SupabaseClient,
) {
  const userId = await resolveUserId([sub.metadata?.user_id], sub.customer, supabase)
  const { error } = await supabase
    .from('subscriptions')
    .update({
      stripe_subscription_id: sub.id,
      stripe_subscription_status: sub.status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
  if (error) throw error
}

// ── handleSubscriptionDeleted ──────────────────────────────────────────────
// Drops plan to free, preserves remaining credits (user paid for them).
// Fully retry-safe: subscriptions UPDATE is idempotent (SET operations);
// ledger INSERT treats 23505 as "already applied on previous attempt".
async function handleSubscriptionDeleted(
  sub: Stripe.Subscription,
  supabase: SupabaseClient,
) {
  const userId = await resolveUserId([sub.metadata?.user_id], sub.customer, supabase)

  const { data: existing, error: fetchError } = await supabase
    .from('subscriptions')
    .select('credits_remaining')
    .eq('id', userId)
    .single()
  if (fetchError) throw fetchError

  const currentCredits = existing?.credits_remaining ?? 0
  const now = new Date().toISOString()

  const [subResult, ledgerResult, eventResult] = await Promise.all([
    supabase.from('subscriptions').update({
      plan: 'free',
      monthly_credits: 5,
      stripe_subscription_id: null,
      stripe_subscription_status: 'canceled',
      payment_past_due: false,
      updated_at: now,
      // credits_remaining intentionally NOT touched
    }).eq('id', userId),
    supabase.from('credits_ledger').insert({
      user_id: userId,
      delta: 0,
      operation: 'subscription_cancelled',
      external_reference_id: sub.id,
      balance_after: currentCredits,
    }),
    supabase.from('events').insert({
      user_id: userId,
      event_name: 'subscription_cancelled',
      properties: { previous_plan: sub.metadata?.plan_id ?? 'unknown' },
    }),
  ])
  if (subResult.error) throw subResult.error
  if (ledgerResult.error && ledgerResult.error.code !== '23505') throw ledgerResult.error
  if (eventResult.error && eventResult.error.code !== '23505') throw eventResult.error
}
