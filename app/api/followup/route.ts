import Anthropic from '@anthropic-ai/sdk'
import { createAuthClient, createClient, createServiceClient } from '@/lib/supabase/server'
import { extractJsonString } from '@/lib/json-extractor'
import { validateFollowupResponse } from '@/lib/validators'
import { SYSTEM_PROMPT, buildFollowupUserPrompt } from '@/lib/prompt-builder'
import type { ToneVariant, PipelineBudget, GoalId, Profession, FactToggles } from '@/lib/types'
import { runVariantPipeline } from '@/lib/pipeline'
import { withCors, corsOptions } from '@/lib/cors'

const VALID_TONE_VARIANTS = ['diplomatic', 'firm', 'boundary-setting']
const VALID_GOALS = [
  'enforce_scope_boundary', 'request_payment_before_continuing', 'decline_politely',
  'offer_paid_extension', 'set_expectations_clearly', 'deescalate_tension',
  'end_project', 'ask_for_clarification',
]
const VALID_PROFESSIONS = ['designer', 'copywriter', 'marketer', 'developer', 'consultant', 'agency', 'other']

export async function OPTIONS() {
  return corsOptions()
}

function err(status: number, code: string, reason: string) {
  return withCors(Response.json({ status: code, reason }, { status }))
}

async function callClaude(userPrompt: string): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured')
  }

  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 600,
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userPrompt }],
  })

  const u = message.usage as typeof message.usage & { cache_creation_input_tokens?: number; cache_read_input_tokens?: number }
  const inputCost = ((u.input_tokens / 1_000_000) * 3) + ((u.cache_creation_input_tokens ?? 0) / 1_000_000 * 3.75) - ((u.cache_read_input_tokens ?? 0) / 1_000_000 * 2.7)
  const outputCost = (u.output_tokens / 1_000_000) * 15
  console.log(`[tokens:followup] in=${u.input_tokens} out=${u.output_tokens} cache_write=${u.cache_creation_input_tokens ?? 0} cache_read=${u.cache_read_input_tokens ?? 0} cost=$${(inputCost + outputCost).toFixed(5)}`)

  return message.content
    .filter(block => block.type === 'text')
    .map(block => (block as { type: 'text'; text: string }).text)
    .join('')
}

export async function POST(request: Request): Promise<Response> {
  // ── Auth (follow-ups require authentication — parent generation is user-owned) ──
  const { data: { user } } = await createAuthClient(request).getUser()
  const supabase = await createClient()
  const serviceSupabase = createServiceClient()
  if (!user) return err(401, 'AUTH_ERROR', 'Authentication required')

  // ── Parse body ─────────────────────────────────────────────────────────────
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return err(400, 'CLIENT_ERROR', 'Invalid JSON body')
  }

  // ── Validate inputs ────────────────────────────────────────────────────────
  const parent_generation_id = typeof body.parent_generation_id === 'string' ? body.parent_generation_id.trim() : ''
  if (!parent_generation_id) return err(400, 'CLIENT_ERROR', 'parent_generation_id is required')
  if (!/^[0-9a-f-]{36}$/.test(parent_generation_id)) return err(400, 'CLIENT_ERROR', 'parent_generation_id must be a valid UUID')

  const selected_tone_variant = typeof body.selected_tone_variant === 'string' ? body.selected_tone_variant : ''
  if (!VALID_TONE_VARIANTS.includes(selected_tone_variant)) {
    return err(400, 'CLIENT_ERROR', `Invalid selected_tone_variant. Must be one of: ${VALID_TONE_VARIANTS.join(', ')}`)
  }

  const client_followup_message = typeof body.client_followup_message === 'string' ? body.client_followup_message.trim() : ''
  if (!client_followup_message) return err(400, 'CLIENT_ERROR', 'client_followup_message is required')
  if (client_followup_message.length > 3000) return err(400, 'CLIENT_ERROR', 'client_followup_message exceeds 3000 characters')

  const goal = VALID_GOALS.includes(body.goal as string) ? (body.goal as GoalId) : null
  if (!goal) return err(400, 'CLIENT_ERROR', `Invalid goal. Must be one of: ${VALID_GOALS.join(', ')}`)

  const profession = VALID_PROFESSIONS.includes(body.profession as string) ? (body.profession as Profession) : 'designer'

  const fact_toggles_raw = typeof body.fact_toggles === 'object' && body.fact_toggles !== null
    ? body.fact_toggles as Record<string, boolean>
    : {}

  const fact_toggles: FactToggles = {
    outside_scope: Boolean(fact_toggles_raw.outside_scope),
    revisions_used: Boolean(fact_toggles_raw.revisions_used),
    payment_overdue: Boolean(fact_toggles_raw.payment_overdue),
    timeline_affected: Boolean(fact_toggles_raw.timeline_affected),
    keep_relationship: Boolean(fact_toggles_raw.keep_relationship),
    repeat_offender: Boolean(fact_toggles_raw.repeat_offender),
  }

  const custom_detail = typeof body.custom_detail === 'string' ? body.custom_detail.slice(0, 500) : ''
  const must_include = Array.isArray(body.must_include) ? body.must_include.slice(0, 10).map(String) : []
  const must_avoid = Array.isArray(body.must_avoid) ? body.must_avoid.slice(0, 10).map(String) : []

  // ── Credits check ──────────────────────────────────────────────────────────
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('credits_remaining')
    .eq('id', user.id)
    .single()

  if (!sub || sub.credits_remaining <= 0) {
    return err(402, 'CREDIT_ERROR', 'No credits remaining. Please upgrade your plan.')
  }

  // ── Fetch parent generation + variant (ownership enforced) ────────────────
  const { data: parentGen } = await supabase
    .from('generations')
    .select('id, client_message, tone, profession, stance_summary')
    .eq('id', parent_generation_id)
    .eq('user_id', user.id)
    .single()

  if (!parentGen) return err(404, 'CLIENT_ERROR', 'Parent generation not found')

  const { data: parentVariant } = await supabase
    .from('generation_variants')
    .select('response_text')
    .eq('generation_id', parent_generation_id)
    .eq('tone_variant', selected_tone_variant)
    .single()

  if (!parentVariant) return err(404, 'CLIENT_ERROR', 'Variant not found for the selected tone')

  // ── Load user context for prompt ───────────────────────────────────────────
  const [profileResult, policyResult] = await Promise.all([
    supabase.from('user_profiles').select('primary_gig').eq('id', user.id).single(),
    supabase.from('user_policies').select('revision_policy, scope_policy, payment_policy, relationship_priority').eq('id', user.id).single(),
  ])

  const resolvedProfession = (profileResult.data?.primary_gig as Profession | undefined) ?? profession

  const businessRules: Record<string, string> = {}
  if (policyResult.data?.revision_policy) businessRules.revision_policy = policyResult.data.revision_policy
  if (policyResult.data?.scope_policy) businessRules.scope_policy = policyResult.data.scope_policy
  if (policyResult.data?.payment_policy) businessRules.payment_policy = policyResult.data.payment_policy
  if (policyResult.data?.relationship_priority) businessRules.relationship_priority = policyResult.data.relationship_priority

  const activeToggles = Object.entries(fact_toggles).filter(([, v]) => v).map(([k]) => k)

  // ── Deduct credit (before Claude — prevent free work) ─────────────────────
  const { data: newBalance } = await serviceSupabase.rpc('deduct_credit', { p_user_id: user.id })
  if (newBalance === null) return err(402, 'CREDIT_ERROR', 'No credits remaining. Please upgrade your plan.')

  // ── Call Claude + pipeline (refund on any failure) ────────────────────────
  type FollowupClaudeOutput = NonNullable<ReturnType<typeof validateFollowupResponse>['data']>
  let claudeOutput: FollowupClaudeOutput
  let pipelineResult: Awaited<ReturnType<typeof runVariantPipeline>>
  let generationId: string

  try {
    const userPrompt = buildFollowupUserPrompt({
      originalClientMessage: parentGen.client_message,
      sentReplyText: parentVariant.response_text,
      stanceSummary: (parentGen.stance_summary as string | null) ?? null,
      clientFollowupMessage: client_followup_message,
      toneVariant: selected_tone_variant,
      goal,
      profession: resolvedProfession,
      businessRules,
      factToggles: activeToggles,
      mustInclude: must_include,
      mustAvoid: must_avoid,
      customDetail: custom_detail,
    })

    const rawText = await callClaude(userPrompt)
    const cleaned = extractJsonString(rawText)
    const parsed = JSON.parse(cleaned)
    const result = validateFollowupResponse(parsed)

    if (!result.valid || !result.data) {
      throw new Error('Follow-up response validation failed')
    }

    claudeOutput = result.data

    // ── Quality pipeline (single variant) ─────────────────────────────────
    const budget: PipelineBudget = { remaining: 4 }
    const ctx = {
      tone: selected_tone_variant as ToneVariant,
      clientMessage: client_followup_message,
      goal,
      primaryIssue: claudeOutput.scenario_classification?.primary_issue,
    }

    pipelineResult = await runVariantPipeline(claudeOutput.response_text, selected_tone_variant as ToneVariant, ctx, budget)

    // ── Fallback metadata consistency ────────────────────────────────────
    const isFallback = pipelineResult.stage === 'fallback'
    const finalStratSummary = isFallback
      ? 'Fallback response — original generation did not pass quality checks.'
      : claudeOutput.strategy_summary
    const finalStanceSummary = isFallback ? null : (claudeOutput.stance_summary || null)
    const finalComplianceFlags = isFallback
      ? { invented_facts_detected: false, legal_escalation_present: false, pricing_or_numbers_added: false, timeline_added: false, contract_claim_added: false }
      : claudeOutput.compliance_flags

    // ── Persist to DB ─────────────────────────────────────────────────────
    const { data: gen } = await serviceSupabase
      .from('generations')
      .insert({
        user_id: user.id,
        client_message: client_followup_message,
        goal,
        tone: parentGen.tone,
        length: 'medium',
        profession: resolvedProfession,
        fact_toggles,
        custom_detail,
        scenario_classification: claudeOutput.scenario_classification,
        global_notes: claudeOutput.global_notes,
        credits_used: 1,
        parent_generation_id,
        parent_tone_variant: selected_tone_variant,
        stance_summary: finalStanceSummary,
      })
      .select('id')
      .single()

    if (!gen) throw new Error('DB insert failed — generation row not returned')

    generationId = gen.id

    await serviceSupabase.from('generation_variants').insert({
      generation_id: gen.id,
      tone_variant: selected_tone_variant,
      response_text: pipelineResult.text,
      strategy_summary: finalStratSummary,
      compliance_flags: finalComplianceFlags,
    })

    await serviceSupabase.from('credits_ledger').insert({
      user_id: user.id,
      delta: -1,
      operation: 'followup',
      reference_id: gen.id,
      balance_after: newBalance,
    })

    await serviceSupabase.from('events').insert({
      user_id: user.id,
      event_name: 'followup_completed',
      properties: {
        generation_id: gen.id,
        parent_generation_id,
        goal,
        tone_variant: selected_tone_variant,
        is_fallback: isFallback,
        pipeline_stage: pipelineResult.stage,
      },
    })

    return withCors(Response.json({
      status: isFallback ? 'FALLBACK' : 'SUCCESS',
      data: {
        response_text: pipelineResult.text,
        strategy_summary: finalStratSummary,
        stance_summary: finalStanceSummary,
        compliance_flags: finalComplianceFlags,
        scenario_classification: claudeOutput.scenario_classification,
      },
      generationId,
    }))

  } catch (e) {
    // Refund credit — Claude or DB failed after deduction
    try { await serviceSupabase.rpc('restore_credit', { p_user_id: user.id }) } catch { /* best-effort */ }
    try {
      await serviceSupabase.from('credits_ledger').insert({
        user_id: user.id,
        delta: +1,
        operation: 'followup_refund',
        reference_id: null,
        balance_after: newBalance + 1,
      })
    } catch { /* best-effort */ }

    const msg = e instanceof Error ? e.message : 'Unknown error'
    console.error('[followup] failed after credit deduction:', user.id, msg)
    if (msg.includes('ANTHROPIC_API_KEY')) return err(500, 'NETWORK_ERROR', 'Server configuration error')
    return err(502, 'NETWORK_ERROR', 'AI service unavailable. Your credit has been refunded.')
  }
}
