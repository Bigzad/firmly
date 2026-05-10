import type { ToneVariant, IssueType, GenerationContext, PipelineResult, PipelineBudget } from './types'
import { validateText, sanitize, normalizeIssue } from './content-validator'
import { callClaudeText } from './llm'
import { buildRewritePrompt, buildStrictVariantPrompt } from './prompt-builder'
import { buildExpectationReply } from './expectation-signals'
import { buildDeescalationReply } from './deescalation-signals'
import { analyzeEndProjectSignals, buildEndProjectReply } from './end-project-signals'

// ─── Budget ───────────────────────────────────────────────────────────────────

function consumeBudget(budget: PipelineBudget): boolean {
  if (budget.remaining <= 0) return false
  budget.remaining -= 1
  return true
}

// ─── Fallback ─────────────────────────────────────────────────────────────────

type FallbackMap = Record<ToneVariant, string[]>

const FALLBACKS: Record<IssueType, FallbackMap> = {
  payment: {
    diplomatic: [
      "Understood. Final files are released once payment is received. Once it's confirmed, I'll send everything over.",
      "Understood on the payment timing. Delivery happens after payment clears. Once confirmed, I'll send everything across immediately.",
    ],
    firm: [
      "Final files are delivered after payment is received. I won't release them before payment is confirmed.",
      "Files are released on payment confirmation. Once payment is confirmed, I'll send them over.",
    ],
    'boundary-setting': [
      "No final files will be released before payment is received. Once payment clears, I'll send everything over.",
      "Files go out after payment is confirmed. Not before.",
    ],
  },
  scope: {
    diplomatic: [
      "Thanks for sending these over. The additional items fall outside the current scope and aren't covered under the existing budget. I'll send a separate quote with pricing and timing. Current work continues in the meantime.",
      "Got the list — those additions are outside the agreed scope. I'll put together a separate quote covering pricing and timeline. The current project stays on track.",
    ],
    firm: [
      "The requested changes are outside scope and not included in the existing budget. I'll send a separate quote.",
      "This falls outside the current scope. I'll prepare a separate proposal with pricing.",
    ],
    'boundary-setting': [
      "Those changes won't be folded into the current scope. I'll send a separate quote.",
      "These additions won't be added to the current round. I'll send a separate quote covering them.",
    ],
  },
  timeline: {
    diplomatic: [
      "Understood. The current timeline isn't something I can move on at this stage. I'll send an updated schedule reflecting what's realistic.",
      "Thanks for the update. The deadline isn't adjustable given the current workload. I'll outline what's achievable and share it shortly.",
    ],
    firm: [
      "The timeline can't be moved. I'll send a revised schedule based on current capacity.",
      "That deadline isn't feasible. I'll prepare a realistic timeline and send it over.",
    ],
    'boundary-setting': [
      "The timeline isn't negotiable. I'll send a revised schedule.",
      "That deadline can't be met. I'll send a revised timeline.",
    ],
  },
  revision: {
    diplomatic: [
      "Noted on the revision request. The included revision rounds have been used. I'll send a quote for any additional changes.",
      "Got it — additional revisions fall outside the included rounds. I'll put together pricing for the next round.",
    ],
    firm: [
      "Revision rounds are used up. Additional changes require a separate quote.",
      "The included revisions are exhausted. I'll prepare a quote for further work.",
    ],
    'boundary-setting': [
      "Revision rounds are used up. Additional changes are not included. A separate quote will follow if needed.",
      "No further revisions are included. A separate quote will follow if needed.",
    ],
  },
  other: {
    diplomatic: [
      "Thanks for sending this over. That request isn't covered under the current agreement. I'll follow up with next steps shortly.",
      "Got it — this falls outside what's currently in place. I'll outline the path forward and send it over.",
    ],
    firm: [
      "That's outside the current agreement. I'll send a separate proposal.",
      "Not covered under the current terms. I'll prepare a follow-up with options.",
    ],
    'boundary-setting': [
      "Outside the current agreement. I'll send next steps separately.",
      "Not included. I'll follow up with a separate proposal.",
    ],
  },
}

const CLARIFICATION_FALLBACKS: Record<ToneVariant, string> = {
  diplomatic: "To move forward, I need to know what specifically isn't working. What should be adjusted?",
  firm: "I need specific feedback before making changes. What exactly should be adjusted?",
  'boundary-setting': "Vague feedback isn't actionable. What specifically needs to change?",
}

const DECLINE_FALLBACKS: Record<ToneVariant, string> = {
  diplomatic: "Thanks for asking. That request isn't included in the current scope, so I can't take it on here. I'll keep the agreed work moving as planned.",
  firm: "That request isn't included in the current scope, so I can't take it on. The agreed work continues as planned.",
  'boundary-setting': "That request isn't included in the current scope and won't be added. The agreed work continues on the current brief.",
}

const DEESCALATE_FALLBACKS: Record<ToneVariant, string> = {
  diplomatic: "I hear the frustration. To move this forward, I need specific feedback — what isn't landing and where. Once I have that, I'll confirm the next step.",
  firm: "I hear that. To act on this, I need to know what specifically isn't working. Point to it and I'll respond.",
  'boundary-setting': "I hear the frustration. I need specific feedback to act on — tell me what's not working and I'll respond.",
}

const EXPECTATIONS_FALLBACKS: Record<ToneVariant, string> = {
  diplomatic: "Thanks for checking in on the update process. I'll send updates at clear review points rather than after every individual change, so the process stays focused. I'll send the next update once this round is ready for review.",
  firm: "Updates will happen at clear review points, not after every individual change. That keeps the process focused. I'll send the next update once this round is ready for review.",
  'boundary-setting': "Updates will happen at clear review points, not after every change. I'll send the next update once this round is ready for review.",
}

const CADENCE_REPAIR_ISSUES = new Set([
  'NO_BOUNDARY',
  'NO_NEXT_STEP',
  'NO_DIPLOMATIC_ACK',
  'TOO_LONG',
  'FRAGMENTATION',
  'GENERIC',
  'REPETITION',
  'JUSTIFICATION_LEAK',
])

const END_PROJECT_CONFLICT_REPAIR_ISSUES = new Set([
  'GOAL_CONFLICT',
  'FRAGMENTATION',
  'NO_NEXT_STEP',
  'JUSTIFICATION_LEAK',
  'TOO_LONG',
])

function isCadenceExpectationContext(ctx: GenerationContext): boolean {
  return ctx.goal === 'set_expectations_clearly'
}

function cadenceExpectationRepair(tone: ToneVariant, ctx: GenerationContext, issues: string[]): PipelineResult | null {
  if (!isCadenceExpectationContext(ctx)) return null
  if (!issues.every(issue => CADENCE_REPAIR_ISSUES.has(issue))) return null

  const text = buildExpectationReply(tone, ctx.clientMessage)
  const validation = validateText(text, tone, ctx.primaryIssue, ctx.goal, ctx.clientMessage)
  if (!validation.pass) return null

  return {
    text,
    tone,
    stage: 'rewrite',
    issues: validation.issues,
    score: validation.score,
  }
}

function endProjectConflictRepair(tone: ToneVariant, ctx: GenerationContext, issues: string[]): PipelineResult | null {
  if (ctx.goal !== 'end_project') return null
  if (!analyzeEndProjectSignals(ctx.clientMessage).conflictClose) return null
  if (!issues.every(issue => END_PROJECT_CONFLICT_REPAIR_ISSUES.has(issue))) return null

  const text = buildEndProjectReply(tone, ctx.clientMessage)
  const validation = validateText(text, tone, ctx.primaryIssue, ctx.goal, ctx.clientMessage)
  if (!validation.pass) return null

  return {
    text,
    tone,
    stage: 'rewrite',
    issues: validation.issues,
    score: validation.score,
  }
}

function fallbackText(tone: ToneVariant, primaryIssue?: string, goal?: string, clientMessage?: string): string {
  if (goal === 'ask_for_clarification') {
    return CLARIFICATION_FALLBACKS[tone]
  }
  if (goal === 'decline_politely') {
    return DECLINE_FALLBACKS[tone]
  }
  if (goal === 'deescalate_tension') {
    return clientMessage ? buildDeescalationReply(tone, clientMessage) : DEESCALATE_FALLBACKS[tone]
  }
  if (goal === 'end_project') {
    return buildEndProjectReply(tone, clientMessage)
  }
  const key = normalizeIssue(primaryIssue)
  if (goal === 'set_expectations_clearly') {
    return clientMessage ? buildExpectationReply(tone, clientMessage) : EXPECTATIONS_FALLBACKS[tone]
  }
  const options = FALLBACKS[key][tone]
  return options[Math.floor(Math.random() * options.length)]
}

export function fallbackResult(tone: ToneVariant, primaryIssue?: string, goal?: string, clientMessage?: string): PipelineResult {
  return {
    text: fallbackText(tone, primaryIssue, goal, clientMessage),
    tone,
    stage: 'fallback',
    issues: [],
    score: 100,
  }
}

// ─── Per-Variant Pipeline ─────────────────────────────────────────────────────

export async function runVariantPipeline(
  text: string,
  tone: ToneVariant,
  ctx: GenerationContext,
  budget: PipelineBudget,
): Promise<PipelineResult> {
  const { primaryIssue, goal } = ctx

  // Guard: empty or broken input
  const safeText = sanitize(text)
  if (!safeText || safeText.length < 10) {
    console.log(`[pipeline] fallback tone=${tone} primary_issue=${primaryIssue ?? 'unknown'} stage=empty_guard issues=[EMPTY_OUTPUT]`)
    return fallbackResult(tone, primaryIssue, goal, ctx.clientMessage)
  }

  // Stage 1: validate initial text
  const initial = validateText(safeText, tone, primaryIssue, goal, ctx.clientMessage)
  if (initial.pass) {
    return { text: safeText, tone, stage: 'initial', issues: initial.issues, score: initial.score }
  }

  const deterministicRepair = cadenceExpectationRepair(tone, ctx, initial.issues)
  if (deterministicRepair) {
    return deterministicRepair
  }

  const deterministicEndProjectRepair = endProjectConflictRepair(tone, ctx, initial.issues)
  if (deterministicEndProjectRepair) {
    return deterministicEndProjectRepair
  }

  // Short-circuit: ISSUE_MISALIGNMENT can't be fixed by rephrasing — the model picked the wrong issue entirely.
  // Skip rewrite/regenerate and go straight to fallback to save 1-2 LLM calls per variant.
  if (initial.issues.includes('ISSUE_MISALIGNMENT')) {
    console.log(`[pipeline] short-circuit fallback tone=${tone} primary_issue=${primaryIssue ?? 'unknown'} reason=issue_misalignment issues=${JSON.stringify(initial.issues)}`)
    return fallbackResult(tone, primaryIssue, goal, ctx.clientMessage)
  }

  // Stage 2: rewrite
  if (consumeBudget(budget)) {
    try {
      const rewritten = sanitize(await callClaudeText(
        buildRewritePrompt(safeText, tone, initial.issues, ctx),
        { temperature: 0.2, maxTokens: 300 },
      ))
      if (rewritten && rewritten.length >= 10) {
        const rv = validateText(rewritten, tone, primaryIssue, goal, ctx.clientMessage)
        if (rv.pass) {
          return { text: rewritten, tone, stage: 'rewrite', issues: rv.issues, score: rv.score }
        }

        // Stage 3: regenerate
        if (consumeBudget(budget)) {
          try {
            const regenerated = sanitize(await callClaudeText(
              buildStrictVariantPrompt(ctx),
              { temperature: 0.1, maxTokens: 300 },
            ))
            if (regenerated && regenerated.length >= 10) {
              const regv = validateText(regenerated, tone, primaryIssue, goal, ctx.clientMessage)
              if (regv.pass) {
                return { text: regenerated, tone, stage: 'regenerate', issues: regv.issues, score: regv.score }
              }
            }
          } catch {
            // timeout or error — fall through to fallback
          }
        }
      }
    } catch {
      // timeout or error — fall through to fallback
    }
  }

  console.log(`[pipeline] fallback tone=${tone} primary_issue=${primaryIssue ?? 'unknown'} stage=pipeline_exhausted issues=${JSON.stringify(initial.issues)}`)
  return fallbackResult(tone, primaryIssue, goal, ctx.clientMessage)
}

// ─── Deduplication ────────────────────────────────────────────────────────────

const MAX_DEDUP_ATTEMPTS = 1
const SIMILARITY_THRESHOLD = 0.85

function similarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().split(/\s+/))
  const wordsB = new Set(b.toLowerCase().split(/\s+/))
  const intersection = [...wordsA].filter(w => wordsB.has(w)).length
  const jaccard = intersection / Math.max(wordsA.size, wordsB.size)
  const lenBoost = Math.abs(a.length - b.length) < 20 ? 0.05 : 0
  return Math.min(1, jaccard + lenBoost)
}

export async function deduplicateVariants(
  results: PipelineResult[],
  ctxs: GenerationContext[],
  budget: PipelineBudget,
): Promise<PipelineResult[]> {
  const out = [...results]

  for (let i = 0; i < out.length - 1; i++) {
    if (similarity(out[i].text, out[i + 1].text) > SIMILARITY_THRESHOLD) {
      // Regenerate the weaker one (lower score); j is its index
      const j = out[i].score >= out[i + 1].score ? i + 1 : i

      if (!consumeBudget(budget)) break

      try {
        const regenerated = sanitize(await callClaudeText(
          buildStrictVariantPrompt(ctxs[j]),
          { temperature: 0.3, maxTokens: 300 },
        ))
        if (regenerated && regenerated.length >= 10) {
          const rv = validateText(regenerated, out[j].tone, ctxs[j]?.primaryIssue, ctxs[j]?.goal, ctxs[j]?.clientMessage)
          out[j] = {
            text: regenerated,
            tone: out[j].tone,
            stage: 'regenerate',
            issues: rv.issues,
            score: rv.score,
          }
        }
      } catch {
        // timeout — accept current output
      }
      // MAX_DEDUP_ATTEMPTS = 1: never loop back to re-check similarity
      void MAX_DEDUP_ATTEMPTS
    }
  }

  // Final validation pass
  return out.map((r, i) => {
    const pi = ctxs[i]?.primaryIssue
    const goal = ctxs[i]?.goal
    const v = validateText(r.text, r.tone, pi, goal, ctxs[i]?.clientMessage)
    if (!v.pass) {
      console.log(`[pipeline] final-validation fallback tone=${r.tone} primary_issue=${pi ?? 'unknown'} stage=${r.stage} issues=${JSON.stringify(v.issues)}`)
      return fallbackResult(r.tone, pi, goal, ctxs[i]?.clientMessage)
    }
    return r
  })
}
