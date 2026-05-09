import Anthropic from '@anthropic-ai/sdk'
import { createAuthClient, createClient, createServiceClient } from '@/lib/supabase/server'
import { extractJsonString } from '@/lib/json-extractor'
import { validateRegenerateResponse, computeDriftScore, validateVoiceRules, stripVoiceViolations } from '@/lib/validators'
import { SYSTEM_PROMPT, buildRegeneratePrompt } from '@/lib/prompt-builder'
import { DRIFT_THRESHOLD } from '@/lib/constants'
import { withCors, corsOptions } from '@/lib/cors'

export async function OPTIONS() {
  return corsOptions()
}

function err(status: number, code: string, reason: string) {
  return withCors(Response.json({ status: code, reason }, { status }))
}

export async function POST(request: Request): Promise<Response> {
  // ── Auth check ───────────────────────────────────────────────────────────
  const { data: { user } } = await createAuthClient(request).getUser()
  const supabase = await createClient()
  const serviceSupabase = createServiceClient()

  if (!user) return err(401, 'AUTH_ERROR', 'Authentication required')

  // ── Credits check ─────────────────────────────────────────────────────────
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('credits_remaining')
    .eq('id', user.id)
    .single()

  if (!sub || sub.credits_remaining <= 0) {
    return err(402, 'CREDIT_ERROR', 'No credits remaining. Please upgrade your plan.')
  }

  // ── Parse body ────────────────────────────────────────────────────────────
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return err(400, 'CLIENT_ERROR', 'Invalid JSON body')
  }

  const variant_id = typeof body.variant_id === 'string' ? body.variant_id : null
  const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : ''
  const original_response_text = typeof body.original_response_text === 'string' ? body.original_response_text : ''
  const original_strategy_summary = typeof body.original_strategy_summary === 'string' ? body.original_strategy_summary : ''
  const goal = typeof body.goal === 'string' ? body.goal : 'set_expectations_clearly'
  const tone = typeof body.tone === 'string' ? body.tone : 'balanced'
  const profession = typeof body.profession === 'string' ? body.profession : 'designer'
  const client_message = typeof body.client_message === 'string' ? body.client_message.trim() : ''
  const fact_toggles = body.fact_toggles && typeof body.fact_toggles === 'object' ? body.fact_toggles as Record<string, boolean> : {}

  if (!variant_id) return err(400, 'CLIENT_ERROR', 'variant_id is required')
  if (!instruction) return err(400, 'CLIENT_ERROR', 'instruction is required')
  if (!original_response_text) return err(400, 'CLIENT_ERROR', 'original_response_text is required')

  // ── Build prompt ──────────────────────────────────────────────────────────
  const userPrompt = buildRegeneratePrompt(
    { response_text: original_response_text, strategy_summary: original_strategy_summary },
    instruction,
    goal,
    tone,
    profession,
    client_message,
    fact_toggles,
  )

  // ── Call Claude ───────────────────────────────────────────────────────────
  if (!process.env.ANTHROPIC_API_KEY) return err(500, 'NETWORK_ERROR', 'Server configuration error')

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  let rawText: string
  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 600,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: userPrompt }],
    })
    const u = message.usage as typeof message.usage & { cache_creation_input_tokens?: number; cache_read_input_tokens?: number }
    const inputCost = ((u.input_tokens / 1_000_000) * 3) + ((u.cache_creation_input_tokens ?? 0) / 1_000_000 * 3.75) - ((u.cache_read_input_tokens ?? 0) / 1_000_000 * 2.7)
    const outputCost = (u.output_tokens / 1_000_000) * 15
    console.log(`[tokens:regenerate] in=${u.input_tokens} out=${u.output_tokens} cache_write=${u.cache_creation_input_tokens ?? 0} cache_read=${u.cache_read_input_tokens ?? 0} cost=$${(inputCost + outputCost).toFixed(5)}`)
    rawText = message.content
      .filter(b => b.type === 'text')
      .map(b => (b as { type: 'text'; text: string }).text)
      .join('')
  } catch (e) {
    return err(502, 'NETWORK_ERROR', 'AI service unavailable. Please try again.')
  }

  // ── Extract & validate ────────────────────────────────────────────────────
  const parseResponse = (text: string) => {
    const cleaned = extractJsonString(text)
    const parsed = JSON.parse(cleaned)
    return validateRegenerateResponse(parsed)
  }

  let result = (() => { try { return parseResponse(rawText) } catch { return null } })()
  if (!result?.valid || !result.data) {
    return err(422, 'VALIDATION_FAILED', result?.errors.join('; ') ?? 'Invalid response')
  }
  let responseData = result.data

  // ── Drift detection + auto-retry ─────────────────────────────────────────
  let driftScore = computeDriftScore(original_response_text, responseData.response_text)
  let drift_warning = driftScore < DRIFT_THRESHOLD

  if (drift_warning) {
    // Retry once with explicit preservation instruction
    const preservePrompt = buildRegeneratePrompt(
      { response_text: original_response_text, strategy_summary: original_strategy_summary },
      instruction + '\n\nCRITICAL: Preserve the original meaning exactly. Only modify the requested dimension. Do not change the overall structure or key phrases.',
      goal, tone, profession,
    )
    try {
      const retryMsg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 400,
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: preservePrompt }],
      })
      const retryText = retryMsg.content.filter(b => b.type === 'text').map(b => (b as { type: 'text'; text: string }).text).join('')
      const retryResult = (() => { try { return parseResponse(retryText) } catch { return null } })()

      if (retryResult?.valid && retryResult.data) {
        const retryDrift = computeDriftScore(original_response_text, retryResult.data.response_text)
        if (retryDrift >= DRIFT_THRESHOLD) {
          // Retry improved drift — use it
          result = retryResult
          responseData = retryResult.data
          driftScore = retryDrift
          drift_warning = false
        }
        // else: retry still bad → return original below
      }
    } catch { /* fall through */ }

    // If still high drift after retry, return original unchanged
    if (drift_warning) {
      return withCors(Response.json({
        status: 'ORIGINAL_PRESERVED',
        data: {
          response_text: original_response_text,
          strategy_summary: original_strategy_summary,
          compliance_flags: { invented_facts_detected: false, legal_escalation_present: false, pricing_or_numbers_added: false, timeline_added: false, contract_claim_added: false },
        },
        drift_warning: true,
        message: 'Regeneration changed meaning too significantly. Original response preserved.',
      }))
    }
  }

  // ── Voice rule enforcement ────────────────────────────────────────────────
  const { data: profileData } = await supabase.from('user_profiles').select('style_rules').eq('id', user.id).single()
  const styleRules = (profileData?.style_rules as string[] | undefined) ?? []
  if (styleRules.length > 0) {
    const violations = validateVoiceRules(responseData.response_text, styleRules)
    if (violations.length > 0) {
      responseData.response_text = stripVoiceViolations(responseData.response_text, styleRules)
    }
  }

  // ── Persist ───────────────────────────────────────────────────────────────
  // user.id is established by the auth check above (early-return if !user) —
  // service_role write is gated by that check.
  await serviceSupabase.from('regeneration_requests').insert({
    variant_id,
    user_id: user.id,
    instruction,
    result_text: responseData.response_text,
    credits_used: 1,
  })

  // Atomic credit deduction — single UPDATE WHERE credits_remaining > 0 RETURNING.
  // Returns null if the row did not match (race: another request consumed the last credit).
  const { data: newBalance, error: debitError } = await serviceSupabase
    .rpc('deduct_credit', { p_user_id: user.id })

  if (debitError) {
    console.error('[regenerate] deduct_credit rpc failed:', user.id, debitError)
    return err(500, 'INTERNAL_ERROR', 'Credit deduction failed. Please try again.')
  }
  if (newBalance === null) {
    return err(402, 'CREDIT_ERROR', 'No credits remaining. Please upgrade your plan.')
  }

  const { error: ledgerError } = await serviceSupabase.from('credits_ledger').insert({
    user_id: user.id,
    delta: -1,
    operation: 'regenerate',
    reference_id: variant_id,
    balance_after: newBalance,
  })
  if (ledgerError && ledgerError.code !== '23505') {
    console.error('[regenerate] ledger insert failed:', user.id, ledgerError)
  }

  // Track event
  await serviceSupabase.from('events').insert({
    user_id: user.id,
    event_name: 'regeneration_requested',
    properties: { instruction, drift_score: driftScore, drift_warning },
  })

  return withCors(Response.json({ status: 'SUCCESS', data: responseData, drift_warning }))
}
