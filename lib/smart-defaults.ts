import type { GoalId, FactToggles } from './types'

interface SmartDefaults {
  suggestedGoal: GoalId | null
  suggestedToggles: Partial<FactToggles>
  detectedContext: string | null
}

const KEYWORD_RULES: Array<{
  patterns: RegExp[]
  goal: GoalId
  toggles: Partial<FactToggles>
  context: string
}> = [
  {
    patterns: [/\bpay(ment)?\b/i, /\binvoice\b/i, /\bowed?\b/i, /\bunpaid\b/i, /\boverdue\b/i],
    goal: 'request_payment_before_continuing',
    toggles: { payment_overdue: true },
    context: 'Payment issue detected',
  },
  {
    patterns: [/\bscope\b/i, /\bextra\b/i, /\badditional\b/i, /\boutside\b/i, /\bnot included\b/i, /\bmore work\b/i],
    goal: 'enforce_scope_boundary',
    toggles: { outside_scope: true },
    context: 'Scope creep detected',
  },
  {
    patterns: [/\brevision\b/i, /\bredo\b/i, /\bchange again\b/i, /\bsame thing\b/i],
    goal: 'set_expectations_clearly',
    toggles: { revisions_used: true },
    context: 'Revision request detected',
  },
  {
    patterns: [/\bcancel\b/i, /\bnot working out\b/i, /\bend this\b/i, /\bstop working\b/i],
    goal: 'end_project',
    toggles: {},
    context: 'Project cancellation detected',
  },
  {
    patterns: [/\burgent\b/i, /\basap\b/i, /\bimmediate\b/i, /\bright away\b/i, /\btoday\b/i],
    goal: 'set_expectations_clearly',
    toggles: { timeline_affected: true },
    context: 'Urgency / timeline pressure detected',
  },
  {
    patterns: [/\bangry\b/i, /\bunacceptable\b/i, /\bdisappointed\b/i, /\bfrustra\w+\b/i, /\bupset\b/i],
    goal: 'deescalate_tension',
    toggles: {},
    context: 'High tension detected',
  },
  {
    patterns: [/\bdecline\b/i, /\bno thanks\b/i, /\bnot interested\b/i, /\bpass on\b/i],
    goal: 'decline_politely',
    toggles: {},
    context: 'Decline scenario detected',
  },
  {
    patterns: [/\bwhat do you mean\b/i, /\bcan you clarify\b/i, /\bconfused\b/i, /\bnot sure what\b/i],
    goal: 'ask_for_clarification',
    toggles: {},
    context: 'Clarity needed',
  },
]

/**
 * Analyze a client message and return smart pre-selections.
 * Returns null values when nothing can be confidently detected.
 */
export function detectSmartDefaults(clientMessage: string): SmartDefaults {
  if (!clientMessage || clientMessage.trim().length < 20) {
    return { suggestedGoal: null, suggestedToggles: {}, detectedContext: null }
  }

  const scores: Map<GoalId, { score: number; toggles: Partial<FactToggles>; context: string }> = new Map()

  for (const rule of KEYWORD_RULES) {
    const matchCount = rule.patterns.filter(p => p.test(clientMessage)).length
    if (matchCount === 0) continue

    const existing = scores.get(rule.goal)
    if (!existing || matchCount > existing.score) {
      scores.set(rule.goal, { score: matchCount, toggles: rule.toggles, context: rule.context })
    }
  }

  if (scores.size === 0) {
    return { suggestedGoal: null, suggestedToggles: {}, detectedContext: null }
  }

  // Pick the rule with highest match count
  let bestGoal: GoalId | null = null
  let bestScore = 0
  let bestToggles: Partial<FactToggles> = {}
  let bestContext: string | null = null

  for (const [goal, { score, toggles, context }] of scores.entries()) {
    if (score > bestScore) {
      bestScore = score
      bestGoal = goal
      bestToggles = toggles
      bestContext = context
    }
  }

  // Check for repeat offender signals
  const repeatPatterns = [/\bagain\b/i, /\bsame issue\b/i, /\bnot the first time\b/i, /\bkeep doing this\b/i]
  if (repeatPatterns.some(p => p.test(clientMessage))) {
    bestToggles = { ...bestToggles, repeat_offender: true }
  }

  return {
    suggestedGoal: bestGoal,
    suggestedToggles: bestToggles,
    detectedContext: bestContext,
  }
}
