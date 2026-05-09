import { createClient } from '@/lib/supabase/server'
import {
  analyzeResponseText,
  deriveMicroStyle,
  deriveAdaptiveBehavior,
  STYLE_WINDOW,
  RECENCY_WINDOW,
  type StyleObservation,
  type AdaptiveEvent,
} from '@/lib/adaptive'

export async function GET(): Promise<Response> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return Response.json({ status: 'AUTH_ERROR', reason: 'Not authenticated' }, { status: 401 })
  }

  const [profileResult, policyResult] = await Promise.all([
    supabase.from('user_profiles').select('*').eq('id', user.id).single(),
    supabase.from('user_policies').select('*').eq('id', user.id).single(),
  ])

  return Response.json({
    status: 'SUCCESS',
    data: {
      profile: profileResult.data,
      policy: policyResult.data,
    },
  })
}

export async function PUT(request: Request): Promise<Response> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return Response.json({ status: 'AUTH_ERROR', reason: 'Not authenticated' }, { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return Response.json({ status: 'CLIENT_ERROR', reason: 'Invalid JSON' }, { status: 400 })
  }

  const PROFILE_ALLOWLIST = new Set([
    'primary_gig', 'secondary_gig', 'tertiary_gig',
    'preferred_tone', 'preferred_length',
    'onboarding_complete', 'style_rules',
    'first_name', 'last_name',
  ])
  const POLICY_ALLOWLIST = new Set([
    'revision_policy', 'scope_policy', 'payment_policy', 'relationship_priority',
  ])

  function pickAllowed(input: Record<string, unknown>, allowlist: Set<string>) {
    return Object.fromEntries(Object.entries(input).filter(([k]) => allowlist.has(k)))
  }

  const updates: { profile?: Record<string, unknown>; policy?: Record<string, unknown> } = {}

  if (body.profile && typeof body.profile === 'object' && !Array.isArray(body.profile)) {
    const picked = pickAllowed(body.profile as Record<string, unknown>, PROFILE_ALLOWLIST)
    if (Object.keys(picked).length > 0) updates.profile = picked
  }
  if (body.policy && typeof body.policy === 'object' && !Array.isArray(body.policy)) {
    const picked = pickAllowed(body.policy as Record<string, unknown>, POLICY_ALLOWLIST)
    if (Object.keys(picked).length > 0) updates.policy = picked
  }

  const ops = []

  if (updates.profile) {
    ops.push(
      supabase.from('user_profiles')
        .upsert({ id: user.id, ...updates.profile, updated_at: new Date().toISOString() })
    )
  }

  if (updates.policy) {
    ops.push(
      supabase.from('user_policies')
        .upsert({ id: user.id, ...updates.policy, updated_at: new Date().toISOString() })
    )
  }

  await Promise.all(ops)

  return Response.json({ status: 'SUCCESS' })
}

export async function PATCH(request: Request): Promise<Response> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ status: 'AUTH_ERROR' }, { status: 401 })

  let body: Record<string, unknown>
  try { body = await request.json() } catch { return Response.json({ status: 'CLIENT_ERROR' }, { status: 400 }) }

  const { data: profile } = await supabase.from('user_profiles').select('adaptive_behavior').eq('id', user.id).single()
  const stored = profile?.adaptive_behavior as {
    events?: AdaptiveEvent[]
    style_observations?: StyleObservation[]
  } | undefined
  const events: AdaptiveEvent[] = stored?.events ?? []
  const styleObservations: StyleObservation[] = stored?.style_observations ?? []

  const now = new Date().toISOString()

  if (body.copied_variant) {
    events.push({ type: 'copy', variant: body.copied_variant as 'diplomatic' | 'firm' | 'boundary-setting', ts: now })

    // Analyze the copied text and add a style observation
    if (typeof body.response_text === 'string' && body.response_text.trim().length > 20) {
      styleObservations.push(analyzeResponseText(body.response_text))
    }
  } else if (body.refine_chip) {
    events.push({ type: 'refine', chip: body.refine_chip as string, ts: now })
  } else {
    return Response.json({ status: 'SUCCESS' })
  }

  const trimmedEvents = events.slice(-(RECENCY_WINDOW * 2))
  const trimmedObservations = styleObservations.slice(-STYLE_WINDOW)

  const derived = deriveAdaptiveBehavior(trimmedEvents)
  const micro_style = trimmedObservations.length >= 3 ? deriveMicroStyle(trimmedObservations) : undefined

  const updatePayload: Record<string, unknown> = {
    adaptive_behavior: {
      events: trimmedEvents,
      style_observations: trimmedObservations,
      ...derived,
    },
    updated_at: now,
  }

  // Write derived micro-style to its own column so the generate route
  // can read it directly without parsing the full adaptive_behavior blob.
  if (micro_style) {
    updatePayload.micro_style_profile = micro_style
    updatePayload.micro_style_updated_at = now
  }

  await supabase.from('user_profiles').update(updatePayload).eq('id', user.id)

  return Response.json({ status: 'SUCCESS' })
}
