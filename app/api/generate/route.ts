import Anthropic from '@anthropic-ai/sdk'
import { createAuthClient, createClient, createServiceClient } from '@/lib/supabase/server'
import { extractJsonString } from '@/lib/json-extractor'
import { validateGenerateResponse, validateVoiceRules, stripVoiceViolations, buildVoiceRetryInstruction, detectHallucinations } from '@/lib/validators'
import { SYSTEM_PROMPT, buildUserPrompt, buildCorrectionSuffix, buildRewritePrompt } from '@/lib/prompt-builder'
import type { GenerateFormData, ClaudeOutputPayload, MicroStyleProfile, ToneVariant, PipelineBudget, FactToggles } from '@/lib/types'
import { runVariantPipeline, deduplicateVariants, fallbackResult } from '@/lib/pipeline'
import { callClaudeText } from '@/lib/llm'
import { sanitize } from '@/lib/content-validator'
import { withCors, corsOptions } from '@/lib/cors'

const VALID_GOALS = [
  'enforce_scope_boundary', 'request_payment_before_continuing', 'decline_politely',
  'offer_paid_extension', 'set_expectations_clearly', 'deescalate_tension',
  'end_project', 'ask_for_clarification',
]
const VALID_TONES = ['diplomatic', 'balanced', 'firm', 'assertive']
const VALID_LENGTHS = ['short', 'medium', 'long']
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
    max_tokens: 1000,
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userPrompt }],
  })

  const u = message.usage as typeof message.usage & { cache_creation_input_tokens?: number; cache_read_input_tokens?: number }
  const inputCost = ((u.input_tokens / 1_000_000) * 3) + ((u.cache_creation_input_tokens ?? 0) / 1_000_000 * 3.75) - ((u.cache_read_input_tokens ?? 0) / 1_000_000 * 2.7)
  const outputCost = (u.output_tokens / 1_000_000) * 15
  console.log(`[tokens:generate] in=${u.input_tokens} out=${u.output_tokens} cache_write=${u.cache_creation_input_tokens ?? 0} cache_read=${u.cache_read_input_tokens ?? 0} cost=$${(inputCost + outputCost).toFixed(5)}`)

  return message.content
    .filter(block => block.type === 'text')
    .map(block => (block as { type: 'text'; text: string }).text)
    .join('')
}

export async function POST(request: Request): Promise<Response> {
  // ── Auth check ───────────────────────────────────────────────────────────
  // createAuthClient accepts both cookie (web app) and Bearer token (extension)
  const { data: { user } } = await createAuthClient(request).getUser()
  const supabase = await createClient()
  const serviceSupabase = createServiceClient()

  // ── Parse body ───────────────────────────────────────────────────────────
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return err(400, 'CLIENT_ERROR', 'Invalid JSON body')
  }

  // ── Validate inputs ──────────────────────────────────────────────────────
  const client_message = typeof body.client_message === 'string' ? body.client_message.trim() : ''
  if (!client_message) return err(400, 'CLIENT_ERROR', 'client_message is required')
  if (client_message.length > 3000) return err(400, 'CLIENT_ERROR', 'client_message exceeds 3000 characters')

  const goal = VALID_GOALS.includes(body.goal as string) ? body.goal as string : null
  if (!goal) return err(400, 'CLIENT_ERROR', `Invalid goal. Must be one of: ${VALID_GOALS.join(', ')}`)

  const tone = VALID_TONES.includes(body.tone as string) ? body.tone as string : 'balanced'
  const length = VALID_LENGTHS.includes(body.length as string) ? body.length as string : 'medium'
  const profession = VALID_PROFESSIONS.includes(body.profession as string) ? body.profession as string : 'designer'

  const fact_toggles = typeof body.fact_toggles === 'object' && body.fact_toggles !== null
    ? body.fact_toggles as Record<string, boolean>
    : {}

  const formData: GenerateFormData = {
    client_message,
    goal: goal as GenerateFormData['goal'],
    tone: tone as GenerateFormData['tone'],
    length: length as GenerateFormData['length'],
    profession: profession as GenerateFormData['profession'],
    fact_toggles: {
      outside_scope: Boolean(fact_toggles.outside_scope),
      revisions_used: Boolean(fact_toggles.revisions_used),
      payment_overdue: Boolean(fact_toggles.payment_overdue),
      timeline_affected: Boolean(fact_toggles.timeline_affected),
      keep_relationship: Boolean(fact_toggles.keep_relationship),
      repeat_offender: Boolean(fact_toggles.repeat_offender),
    },
    custom_detail: typeof body.custom_detail === 'string' ? body.custom_detail.slice(0, 500) : '',
    must_include: Array.isArray(body.must_include) ? body.must_include.slice(0, 10).map(String) : [],
    must_avoid: Array.isArray(body.must_avoid) ? body.must_avoid.slice(0, 10).map(String) : [],
  }

  // ── Credits check (authenticated users only) ─────────────────────────────
  if (user) {
    const { data: sub } = await supabase
      .from('subscriptions')
      .select('credits_remaining')
      .eq('id', user.id)
      .single()

    if (sub && sub.credits_remaining <= 0) {
      return err(402, 'CREDIT_ERROR', 'No credits remaining. Please upgrade your plan.')
    }

    // ── Rate limit (10 requests per 60s per user, atomic via Postgres RPC) ──
    const { data: allowed } = await serviceSupabase
      .rpc('check_and_increment_rate_limit', { p_user_id: user.id })
    if (allowed === false) {
      return err(429, 'RATE_LIMITED', 'Too many requests — try again shortly.')
    }
  }

  // ── Load user profile + policies ─────────────────────────────────────────
  let userProfile: Record<string, unknown> | undefined
  let userPolicy: Record<string, string> | undefined
  let adaptiveBehavior: import('@/lib/types').AdaptiveBehavior | undefined

  if (user) {
    const [profileResult, policyResult] = await Promise.all([
      supabase.from('user_profiles').select('*').eq('id', user.id).single(),
      supabase.from('user_policies').select('*').eq('id', user.id).single(),
    ])
    if (profileResult.data) {
      userProfile = profileResult.data as Record<string, unknown>
      const ab = profileResult.data.adaptive_behavior as import('@/lib/types').AdaptiveBehavior | undefined
      // Read micro_style from its dedicated column (not from inside adaptive_behavior).
      // Only inject when the profile exists and has been derived from ≥3 observations
      // (the PATCH handler guarantees this before writing the column).
      const storedMicroStyle = profileResult.data.micro_style_profile as MicroStyleProfile | undefined
      adaptiveBehavior = ab
        ? { ...ab, micro_style: storedMicroStyle }
        : storedMicroStyle
          ? { micro_style: storedMicroStyle }
          : undefined
    }
    if (policyResult.data) userPolicy = policyResult.data as Record<string, string>
  }

  // ── Build prompt ─────────────────────────────────────────────────────────
  const userPrompt = buildUserPrompt(
    formData,
    userProfile as Parameters<typeof buildUserPrompt>[1],
    userPolicy,
    adaptiveBehavior,
  )

  // ── Call Claude (with one retry on validation failure) ───────────────────
  let claudeOutput: ClaudeOutputPayload | null = null
  let isFallback = false
  let retryErrors: string[] = []

  for (let attempt = 0; attempt < 2; attempt++) {
    let rawText: string
    try {
      const prompt = attempt === 0
        ? userPrompt
        : userPrompt + buildCorrectionSuffix(retryErrors)
      rawText = await callClaude(prompt)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error'
      if (msg.includes('ANTHROPIC_API_KEY')) return err(500, 'NETWORK_ERROR', 'Server configuration error')
      return err(502, 'NETWORK_ERROR', 'AI service unavailable. Please try again.')
    }

    let cleaned: string
    try {
      cleaned = extractJsonString(rawText)
    } catch {
      retryErrors = ['Response was not valid JSON']
      continue
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(cleaned)
    } catch {
      retryErrors = ['Response JSON could not be parsed']
      continue
    }

    const result = validateGenerateResponse(parsed)
    if (result.valid && result.data) {
      claudeOutput = result.data
      break
    }

    retryErrors = result.errors
    if (attempt === 1 && result.data && result.data.variants.length > 0) {
      // Use partial result as fallback
      claudeOutput = result.data
      isFallback = true
    }
  }

  // ── Voice rule enforcement ────────────────────────────────────────────────
  const styleRules = (userProfile?.style_rules as string[] | undefined) ?? []

  if (claudeOutput && styleRules.length > 0) {
    const allText = claudeOutput.variants.map(v => v.response_text).join('\n\n')
    const violations = validateVoiceRules(allText, styleRules)

    if (violations.length > 0) {
      // Retry once with explicit violation callout
      const strictPrompt = userPrompt + buildVoiceRetryInstruction(violations)
      let retryRaw: string | null = null
      try { retryRaw = await callClaude(strictPrompt) } catch { /* fall through to strip */ }

      if (retryRaw) {
        try {
          const retryCleaned = extractJsonString(retryRaw)
          const retryParsed = JSON.parse(retryCleaned)
          const retryResult = validateGenerateResponse(retryParsed)
          if (retryResult.valid && retryResult.data) {
            const retryText = retryResult.data.variants.map(v => v.response_text).join('\n\n')
            if (validateVoiceRules(retryText, styleRules).length === 0) {
              claudeOutput = retryResult.data
            } else {
              // Strip violating phrases from retry output as last resort
              retryResult.data.variants = retryResult.data.variants.map(v => ({
                ...v,
                response_text: stripVoiceViolations(v.response_text, styleRules),
              }))
              claudeOutput = retryResult.data
            }
          }
        } catch { /* fall through to strip original */ }
      }

      if (claudeOutput && validateVoiceRules(claudeOutput.variants.map(v => v.response_text).join('\n\n'), styleRules).length > 0) {
        // Last resort: strip from original output
        claudeOutput.variants = claudeOutput.variants.map(v => ({
          ...v,
          response_text: stripVoiceViolations(v.response_text, styleRules),
        }))
      }
    }
  }

  // ── Final fallback if Claude completely failed ────────────────────────────
  if (!claudeOutput) {
    isFallback = true
    console.error('[generate] fallback triggered after all attempts failed:', { goal, retryErrors })
    claudeOutput = buildFallbackResponse(goal, formData.fact_toggles)
  }

  // ── Generation quality pipeline ───────────────────────────────────────────
  const MAX_PIPELINE_CALLS = 3
  const budget: PipelineBudget = { remaining: MAX_PIPELINE_CALLS }
  const REQUEST_TIMEOUT = 7000

  const ctxs = claudeOutput.variants.map(v => ({
    tone: v.tone_variant as ToneVariant,
    clientMessage: client_message,
    goal,
    primaryIssue: resolvePipelineIssue(goal, formData.fact_toggles, claudeOutput!.scenario_classification.primary_issue ?? undefined),
  }))

  let dedupedResults: Awaited<ReturnType<typeof deduplicateVariants>>

  try {
    const pipelineResults = await Promise.race([
      Promise.all(
        claudeOutput.variants.map((variant, i) =>
          runVariantPipeline(variant.response_text, variant.tone_variant as ToneVariant, ctxs[i], budget),
        ),
      ),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('pipeline timeout')), REQUEST_TIMEOUT),
      ),
    ])
    dedupedResults = await deduplicateVariants(pipelineResults, ctxs, budget)
  } catch {
    // Request-level timeout — replace all variants with fallback for consistency.
    // Prefer Claude's primaryIssue if available; otherwise derive from goal so scope/payment goals
    // never silently fall into the generic 'other' fallback bucket.
    dedupedResults = claudeOutput.variants.map((v, i) => {
      const issue = ctxs[i]?.primaryIssue ?? resolvePipelineIssue(goal, formData.fact_toggles)
      return fallbackResult(v.tone_variant as ToneVariant, issue, ctxs[i]?.goal, client_message)
    })
    isFallback = true
  }

  dedupedResults.forEach((result, i) => {
    claudeOutput!.variants[i].response_text = result.text
  })

  // Only true static fallback text triggers the user-facing "safe fallback replies" banner.
  // 'regenerate' produces fresh model output (with stricter guidance) — that's a quality
  // recovery, not a fallback. Showing the banner for regenerate alarms users about output
  // that's actually clean model generation.
  if (dedupedResults.some(r => r.stage === 'fallback')) {
    isFallback = true
  }

  // ── Hallucination detection + correction ─────────────────────────────────
  // Order: detect → try one correction rewrite → fallback if still hallucinated → preserve flags
  for (let i = 0; i < claudeOutput.variants.length; i++) {
    const variant = claudeOutput.variants[i]
    const initial = detectHallucinations(variant.response_text, client_message, formData.fact_toggles)

    if (initial.hasInventedNumbers || initial.hasFakeContractRef) {
      let corrected = variant.response_text
      let stillBad = true

      // Try one correction rewrite — explicit instruction to remove unsupported facts
      try {
        const correctionPrompt = `Rewrite the following client reply to remove unsupported facts.\n\nUnsupported items detected:\n${initial.hasInventedNumbers ? '- Numbers (counts, percentages, dollar amounts, durations) not present in the client message\n' : ''}${initial.hasFakeContractRef ? '- References to a contract or written agreement not supported by context\n' : ''}\nRemove these. Preserve the boundary, the next step, and the tone (${variant.tone_variant}). Do NOT add new facts. Plain text only. No JSON.\n\nReply:\n${variant.response_text}`

        const rewritten = sanitize(await callClaudeText(correctionPrompt, { temperature: 0.1, maxTokens: 300 }))
        if (rewritten && rewritten.length >= 10) {
          const recheck = detectHallucinations(rewritten, client_message, formData.fact_toggles)
          if (!recheck.hasInventedNumbers && !recheck.hasFakeContractRef) {
            corrected = rewritten
            stillBad = false
          }
        }
      } catch {
        // rewrite failed — fall through to fallback
      }

      if (stillBad) {
        // Use tone/goal-aware fallback as last resort.
        // Same goal-derived-issue fallback as the timeout path: never silently land in 'other'.
        const issue = ctxs[i]?.primaryIssue ?? resolvePipelineIssue(goal, formData.fact_toggles)
        const fb = fallbackResult(variant.tone_variant as ToneVariant, issue, ctxs[i]?.goal, client_message)
        corrected = fb.text
        isFallback = true
      }

      claudeOutput.variants[i].response_text = corrected
    }

    // Recompute compliance flags on the FINAL text (don't trust model-set flags)
    const finalCheck = detectHallucinations(claudeOutput.variants[i].response_text, client_message, formData.fact_toggles)
    claudeOutput.variants[i].compliance_flags = {
      ...claudeOutput.variants[i].compliance_flags,
      invented_facts_detected: finalCheck.hasInventedNumbers,
      contract_claim_added: finalCheck.hasFakeContractRef,
    }
  }

  // ── Persist to DB (authenticated users) ──────────────────────────────────
  claudeOutput.scenario_classification.primary_issue = displayIssueForGoal(
    goal,
    formData.fact_toggles,
    claudeOutput.scenario_classification.primary_issue,
  )

  let generationId = `anon_${Date.now()}`

  if (user) {
    // user.id is set from createAuthClient() above — service_role write is gated by that auth check.
    const { data: gen } = await serviceSupabase
      .from('generations')
      .insert({
        user_id: user.id,
        client_message,
        goal,
        tone,
        length,
        profession,
        fact_toggles: formData.fact_toggles,
        custom_detail: formData.custom_detail,
        scenario_classification: claudeOutput.scenario_classification,
        global_notes: claudeOutput.global_notes,
        credits_used: 1,
      })
      .select('id')
      .single()

    if (gen) {
      generationId = gen.id

      // Insert variants and capture their IDs so the client can use them for refine calls
      const { data: insertedVariants } = await serviceSupabase.from('generation_variants').insert(
        claudeOutput.variants.map(v => ({
          generation_id: gen.id,
          tone_variant: v.tone_variant,
          response_text: v.response_text,
          strategy_summary: v.strategy_summary,
          compliance_flags: v.compliance_flags,
        })),
      ).select('id, tone_variant')

      if (insertedVariants) {
        for (const row of insertedVariants) {
          const variant = claudeOutput.variants.find(v => v.tone_variant === row.tone_variant)
          if (variant) variant.id = row.id
        }
      }

      // Atomic credit deduction — single UPDATE WHERE credits_remaining > 0 RETURNING.
      // Returns null if the row did not match (race: another request consumed the last credit).
      const { data: newBalance, error: debitError } = await serviceSupabase
        .rpc('deduct_credit', { p_user_id: user.id })

      if (debitError) {
        console.error('[generate] deduct_credit rpc failed:', user.id, debitError)
        return err(500, 'INTERNAL_ERROR', 'Credit deduction failed. Please try again.')
      }
      if (newBalance === null) {
        return err(402, 'CREDIT_ERROR', 'No credits remaining. Please upgrade your plan.')
      }

      const { error: ledgerError } = await serviceSupabase.from('credits_ledger').insert({
        user_id: user.id,
        delta: -1,
        operation: 'generate',
        reference_id: gen.id,
        balance_after: newBalance,
      })
      if (ledgerError && ledgerError.code !== '23505') {
        console.error('[generate] ledger insert failed:', user.id, ledgerError)
      }
    }
  }

  // ── Track event ───────────────────────────────────────────────────────────
  if (user) {
    await Promise.all([
      serviceSupabase.from('events').insert({
        user_id: user.id,
        event_name: 'generation_completed',
        properties: { goal, tone, profession, is_fallback: isFallback, generation_id: generationId },
      }),
      serviceSupabase.from('events').insert({
        user_id: user.id,
        event_name: 'pipeline_result',
        properties: {
          generation_id:      generationId,
          primary_issue:      claudeOutput!.scenario_classification.primary_issue,
          stages:             dedupedResults.map(r => r.stage),
          scores:             dedupedResults.map(r => r.score),
          issues_per_variant: dedupedResults.map(r => r.issues),
          fallback_count:     dedupedResults.filter(r => r.stage === 'fallback').length,
          fallback_used:      dedupedResults.some(r => r.stage === 'fallback'),
          budget_remaining:   budget.remaining,
        },
      }),
    ])
  }

  return withCors(Response.json({
    status: isFallback ? 'FALLBACK' : 'SUCCESS',
    data: claudeOutput,
    generationId,
  }))
}

// Maps a goal to the issue type used by fallbackResult so per-tone scope/payment/timeline
// fallbacks are selected correctly. Goals with their own dedicated fallback branches
// (clarification, decline, deescalate, end_project) are handled by fallbackResult itself.
export function goalToIssue(goal: string, factToggles?: FactToggles): string | undefined {
  switch (goal) {
    case 'enforce_scope_boundary':
    case 'offer_paid_extension':
      return 'scope'
    case 'request_payment_before_continuing':
      return 'payment'
    case 'set_expectations_clearly':
      // Infer from fact toggles when possible
      if (factToggles?.payment_overdue) return 'payment'
      if (factToggles?.outside_scope) return 'scope'
      if (factToggles?.timeline_affected) return 'timeline'
      if (factToggles?.revisions_used) return 'revision'
      return undefined // pipeline.ts FALLBACKS will use 'other'
    default:
      return undefined
  }
}

export function resolvePipelineIssue(goal: string, factToggles?: FactToggles, classifiedIssue?: string): string | undefined {
  const goalIssue = goalToIssue(goal, factToggles)

  if (goal === 'set_expectations_clearly') {
    return goalIssue
  }

  if (
    goal === 'ask_for_clarification' ||
    goal === 'decline_politely' ||
    goal === 'deescalate_tension' ||
    goal === 'end_project'
  ) {
    return undefined
  }

  return goalIssue ?? classifiedIssue
}

export function displayIssueForGoal(goal: string, factToggles?: FactToggles, classifiedIssue?: string): string {
  const goalIssue = goalToIssue(goal, factToggles)

  switch (goal) {
    case 'decline_politely':
      return 'decline'
    case 'end_project':
      return 'project closure'
    case 'deescalate_tension':
      return 'tension'
    case 'ask_for_clarification':
      return 'clarification'
    case 'set_expectations_clearly':
      return goalIssue ?? 'expectations'
    default:
      return goalIssue ?? classifiedIssue ?? 'unknown'
  }
}

export function buildFallbackResponse(goal: string, factToggles?: FactToggles): ClaudeOutputPayload {
  const issue = goalToIssue(goal, factToggles)

  const variants: ToneVariant[] = ['diplomatic', 'firm', 'boundary-setting']
  const variantResults = variants.map(tone => {
    const result = fallbackResult(tone, issue, goal)
    return {
      tone_variant: tone,
      response_text: result.text,
      strategy_summary: 'Conservative fallback response.',
      compliance_flags: {
        invented_facts_detected: false,
        legal_escalation_present: false,
        pricing_or_numbers_added: false,
        timeline_added: false,
        contract_claim_added: false,
      },
    }
  })

  return {
    scenario_classification: {
      primary_issue: displayIssueForGoal(goal, factToggles, issue),
      secondary_issue: null,
      emotional_heat: 'medium',
      legal_risk: 'low',
      context_confidence: 'low',
    },
    variants: variantResults,
    global_notes: {
      missing_context_warning: 'Generation encountered an issue. This is a safe fallback response. Please try again with more context.',
      recommended_followup_input: null,
    },
  }
}
