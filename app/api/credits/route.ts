import { createAuthClient, createClient } from '@/lib/supabase/server'
import { withCors, corsOptions } from '@/lib/cors'

export async function OPTIONS() {
  return corsOptions()
}

export async function GET(request: Request): Promise<Response> {
  const { data: { user } } = await createAuthClient(request).getUser()

  if (!user) {
    return withCors(Response.json({ credits: 0, plan: 'anonymous' }))
  }

  const supabase = await createClient()
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('credits_remaining, plan, payment_past_due, stripe_subscription_status')
    .eq('id', user.id)
    .single()

  return withCors(Response.json({
    credits: sub?.credits_remaining ?? 0,
    plan: sub?.plan ?? 'free',
    payment_past_due: sub?.payment_past_due ?? false,
    stripe_subscription_status: sub?.stripe_subscription_status ?? null,
  }))
}
