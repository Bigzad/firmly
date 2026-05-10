import type { ToneVariant, ValidationIssue, TextValidationResult, IssueType } from './types'
import { expectationReplyCoversSignals } from './expectation-signals'
import { analyzeDeescalationSignals, deescalationReplyCoversSignals } from './deescalation-signals'
import { analyzeEndProjectSignals, endProjectReplyCoversSignals } from './end-project-signals'

// ─── Sanitize ─────────────────────────────────────────────────────────────────

export function sanitize(text: string): string {
  return text
    .replace(/^["'`]|["'`]$/g, '')
    .replace(/\*\*/g, '')
    .replace(/^[-*•]\s+/gm, '')
    .replace(/\n+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// ─── Issue Normalization ──────────────────────────────────────────────────────

export function normalizeIssue(raw?: string): IssueType {
  if (!raw) return 'other'
  const t = raw.toLowerCase()
  if (/payment|invoice|balance|overdue|unpaid/.test(t)) return 'payment'
  if (/deadline|timeline|schedule|earlier|sooner|faster|rush|urgent|urgency|asap|expedite|early delivery|early|before the|wrap.*fast|finish.*before|tight.*dead|in a rush|pressure.*deliver|deliver.*pressure/.test(t)) return 'timeline'
  if (/revision|round/.test(t)) return 'revision'
  if (/scope|extra|additional|outside/.test(t)) return 'scope'
  return 'other'
}

// ─── Phrase Patterns ──────────────────────────────────────────────────────────

const BANNED_PHRASES = [
  /\bsorry\b/i, /\bapologi/i, /\bhappy to\b/i, /\bno worries\b/i,
  /\bjust a (small|quick)\b/i, /\bquick (change|tweak)\b/i, /\bshould be easy\b/i,
  /\bif that'?s okay\b/i, /\blet me know if\b/i, /\bwould you like me to\b/i, /\bdoes that work\b/i,
]

const PERMISSION_PATTERNS = [
  /\b(let me know|confirm you want|would you like|does that work|ok with you)\b/i,
]

const LEGAL_TONE_PATTERNS = [
  /\brequires\b/i, /\bas per (the )?agreement\b/i,
  /\bwill not begin until\b/i, /\bapproved scope\b/i,
  // Scoped to payment-domain only: "Payment is required" reads legalistic.
  // Not banning "is required" globally because it's natural English in many contexts.
  /\b(payment|deposit|invoice|balance|fee|amount|funds?) (is|are) required\b/i,
]

const SOFT_WORD_PATTERNS = [
  /\bmaybe\b/i, /\bjust\b/i, /\bperhaps\b/i, /\bkind of\b/i,
]

const GENERIC_PHRASE_PATTERNS = [
  /^i understand\.?$/i, /^i see\.?$/i,
  /\bmakes sense\b/i, /\bunderstand the goal\b/i,
]

const LECTURING_PATTERNS = [
  /\bdoesn'?t change (that|whether|what)\b/i,
  /\bdoesn'?t determine (whether|what|if)\b/i,
  /\b(complexity|effort|size|length|duration) of (a|the|this|that)?\s*(request|change|task|item|update|ask)? ?doesn'?t\b/i,
  /\beffort level doesn'?t\b/i,
  /\bhow (long|big|small) (something|it|that|this|the request|the change) takes? doesn'?t\b/i,
  /\bregardless of (how (long|quick|fast|small|big)|effort|complexity|size)\b/i,
  /\bregardless of (where|what|how)\b/i,
  /\bno matter (where|what|how)\b/i,
]

const PLACEHOLDER_PATTERNS = [
  /\[[^\]]+\]/,
  /\{[^}]+\}/,
  /<[^>\n]+>/,
]

// First-sentence patterns that count as a valid Diplomatic acknowledgment opener.
// Must match brief, neutral, non-validating openers — not warm endorsements of the request itself.
const DIPLOMATIC_ACK_PATTERNS = [
  /^got (it|the list)/i,
  /^thanks for (sending|sharing|laying|the (note|update|message|context))/i,
  /^thanks for (asking|checking in)/i,
  /^thank you for (sending|sharing|the (note|update|message|context))/i,
  /^glad (the|that|to hear)/i,
  /^i('m| am) glad/i,
  /^appreciate (the (note|update|message|context|heads.up)|you flagging)/i,
  /^understood/i,
  /^i see what you('re| are) asking/i,
  /^i understand (the concern|why that)/i,
  /^that gives me a general direction/i,
]

// ─── Structural Checks ────────────────────────────────────────────────────────

function hasBoundary(text: string, issue: IssueType): boolean {
  const t = text.toLowerCase()
  if (issue === 'payment') {
    return /\b(payment|balance|invoice|cleared|confirmed|required|before|received|paid)\b/.test(t)
  }
  if (issue === 'scope') {
    return (
      /\b(outside|not included|not covered|isn'?t (covered|included)|additional|separate)\b/.test(t) ||
      /\bwon'?t be (folded|added|included)\b/.test(t) ||
      /\bisn'?t moving forward as part of\b/.test(t)
    )
  }
  if (issue === 'timeline') {
    return (
      /\b(outside|not included|not covered|won't|will not|can't|cannot)\b/.test(t) ||
      /\b(can't be met|cannot be met|can't be moved|isn't negotiable|isn't feasible|is not feasible|not feasible|not adjustable|stays|stands|remains)\b/.test(t) ||
      /(agreed|original|current).{0,20}(timeline|schedule|deadline|date)/i.test(t) ||
      /(timeline|schedule|deadline|date).{0,20}(agreed|original|current)/i.test(t)
    )
  }
  return (
    /\b(outside|not included|not covered|isn'?t (covered|included)|won't|will not)\b/.test(t) ||
    /\bwon'?t be (folded|added|included)\b/.test(t) ||
    /\bisn'?t moving forward as part of\b/.test(t)
  )
}

function hasNextStep(text: string, issue: IssueType): boolean {
  const t = text.toLowerCase()
  const quoteWillFollow =
    /\b(quote|pricing|estimate|proposal).{0,30}\b(will follow|follows|to follow)\b/.test(t) ||
    /\b(separate|revised) (quote|pricing|estimate|proposal)\b/.test(t)
  const currentWorkContinues = /\bcurrent (work|project) (continues|stays|remains)\b/.test(t)

  if (issue === 'payment') {
    return (
      /\b(once|after|when|as soon as).{0,40}\b(payment|paid|invoice|confirmed|cleared|settled|received)\b/.test(t) ||
      /\bi('ll| will) (send|release|deliver|provide)\b/.test(t)
    )
  }
  if (issue === 'scope') {
    return (
      /\bi('ll| will) (send|prepare|put together|share|outline|follow up|provide).{0,40}\b(quote|pricing|estimate|proposal)\b/.test(t) ||
      /\bi('ll| will) (send|prepare|put together|share|outline|follow up|provide)\b/.test(t) ||
      quoteWillFollow ||
      currentWorkContinues
    )
  }
  if (issue === 'revision') {
    return (
      /\bi('ll| will) (send|prepare|put together|share|outline|follow up|provide).{0,40}\b(quote|pricing|estimate|proposal)\b/.test(t) ||
      /\bi('ll| will) (send|prepare|put together|share|outline|follow up|provide)\b/.test(t) ||
      quoteWillFollow
    )
  }
  return /\bi('ll| will)\b/.test(t)
}

function hasExpectationBoundary(text: string): boolean {
  return (
    /\b(updates?|updated|check-?ins?|communication|progress)\b.{0,100}\b(checkpoints?|review points?|clear review points?|defined points?|not after every|not for every|rather than after every|instead of after every)\b/i.test(text) ||
    /\b(end[- ]of[- ]day|daily|meaningful (changes|progress))\b.{0,80}\b(update|updates|progress|review)\b/i.test(text) ||
    /\b(update|updates|progress|review)\b.{0,80}\b(end[- ]of[- ]day|daily|meaningful (changes|progress))\b/i.test(text)
  )
}

function hasExpectationNextStep(text: string): boolean {
  return (
    /\bi('ll| will) (send|share|provide|confirm).{0,80}\b(update|progress|review|next step)\b/i.test(text) ||
    /\bnext (progress )?update\b/i.test(text) ||
    /\bnext update\b/i.test(text)
  )
}

function hasUnsupportedExpectationClaim(text: string): boolean {
  return (
    /\b(progressing|on schedule|on track|planned check-?in|planned review|scheduled check-?in|agreed review points?|agreed review checkpoints?|current process|current brief|noted on the check-?in)\b/i.test(text) ||
    /\bfeedback\b.{0,30}\b(gets|is|will be)?\s*incorporated\b/i.test(text) ||
    /\b(included|remaining|used|available)\b.{0,30}\brevision rounds?\b/i.test(text) ||
    /\brevision rounds?\b.{0,30}\b(included|remaining|used|available)\b/i.test(text) ||
    /\bscope out\b.{0,60}\b(collaboration|process|structure|workflow)\b/i.test(text)
  )
}

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 0)
}

function wordCount(s: string): number {
  return s.trim().split(/\s+/).length
}

function hasQuestion(text: string): boolean {
  return /\?/.test(text) || /\b(what|which|can you (clarify|specify|describe|tell me))\b/i.test(text)
}

function hasRefusal(text: string): boolean {
  return /\b(not able to|can'?t take that on|cannot take that on|can'?t take it on|cannot take it on|won'?t be taking that on|won'?t be added|isn'?t something I can take on|not something I can take on|I'?m declining|I am declining|I won'?t move forward with that|I will not move forward with that|I can'?t add that|I cannot add that)\b/i.test(text)
}

function hasDeclineClosure(text: string): boolean {
  return (
    /\b(current|agreed|existing|remaining) (work|scope|project) (continues|stays|remains|will continue)\b/i.test(text) ||
    /\bthe (rest|remaining work|everything else) (continues|proceeds|moves forward) (as agreed|as planned)\b/i.test(text) ||
    /\bI'll continue with the (original|agreed|current) (plan|work|scope)\b/i.test(text) ||
    /\bwe'?ll keep the (original|agreed|current) (plan|work|scope|project) moving\b/i.test(text) ||
    /\bI'll keep the (current|agreed|existing) (work|scope|project) moving\b/i.test(text) ||
    /\bthe agreed work continues\b/i.test(text)
  )
}

function hasVagueSubjectiveFeedback(clientMessage?: string): boolean {
  return /\b(premium|modern|better|cleaner|stronger|high-end|high end|polished|professional|doesn'?t feel|does not feel|not feeling|i'?ll know it when i see it|make it pop|more elevated|less plain|more refined|more sleek|more sophisticated)\b/i.test(clientMessage ?? '')
}

function hasChoiceBasedClarification(text: string): boolean {
  return (
    /\b(should I focus on|which area|which part|is this more about|are you referring to|do you want this to feel more|should the direction lean)\b/i.test(text) ||
    /\b(layout|structure|tone|wording|visuals|spacing|color|palette|direction|content|examples|priority|typography|density|style)\b/i.test(text)
  )
}

function isFragmented(text: string): boolean {
  const sentences = splitSentences(text)
  if (sentences.length < 2) return false
  const lens = sentences.map(wordCount)
  const avg = lens.reduce((a, b) => a + b, 0) / lens.length
  return lens.some(l => l < avg * 0.3)
}

function hasBoundaryItemListing(text: string): boolean {
  const t = text.toLowerCase()
  if (/\b(those|these|all) (two|three|four|five|\d+) (items|updates|changes|additions|requests)\b/.test(t)) {
    return true
  }

  // "Both X and Y" listing: catches 2-item enumerations that the 3+ comma rule misses.
  // Example: "Both the strategy calls and the competitor breakdown are separate work."
  // Only flags when the items are scope-nouns AND the sentence is positioned as the boundary
  // (contains scope keywords like "separate", "outside", "additional"); avoids false positives
  // on natural uses like "Both options work."
  const SCOPE_ITEM_NOUNS = /\b(call|breakdown|section|page|update|edit|change|adjustment|revision|deliverable|graphic|image|copy|layout|design|feature|task|item|piece|round|item|module)s?\b/i
  if (
    /\bboth\b/i.test(t) &&
    SCOPE_ITEM_NOUNS.test(t) &&
    /\b(separate|additional|outside|won'?t be (folded|added|included)|isn'?t (included|covered))\b/i.test(t)
  ) {
    // Confirm the "Both ... and ..." actually enumerates: needs both keywords with content between.
    if (/\bboth\b[^.!?]{3,80}\band\b/i.test(text)) {
      return true
    }
  }

  const listSegments = text
    .split(/[.!?;—-]/)
    .map(s => s.trim())
    .filter(Boolean)

  return listSegments.some(segment => {
    const commaCount = (segment.match(/,/g) ?? []).length
    if (commaCount < 2) return false

    const parts = segment
      .split(/,|\band\b/i)
      .map(p => p.trim())
      .filter(p => p.length > 0)

    return parts.length >= 3 && /\b(pricing|testimonial|hero|mobile|section|adjustment|update|edit|change|page|copy|image|layout|revision)\b/i.test(segment)
  })
}

// ─── Issue Alignment ──────────────────────────────────────────────────────────

const ISSUE_SIGNALS: Record<IssueType, RegExp | null> = {
  payment:  /\b(payment|balance|invoice|cleared|confirmed|settled)\b/i,
  scope:    /\b(scope|budget|not included|additional)\b/i,
  timeline: /\b(timeline|schedule|deadline|availability|capacity|feasible|early|rush|moved|adjustable|negotiable)\b/i,
  revision: /\b(revision|round|included|limit|additional)\b/i,
  other:    null,
}

function validateIssueAlignment(text: string, issue: IssueType): boolean {
  const pattern = ISSUE_SIGNALS[issue]
  if (!pattern) return true
  return pattern.test(text)
}

// ─── Validate ─────────────────────────────────────────────────────────────────

const SCORE_PER_ISSUE = 12

export function validateText(text: string, tone: ToneVariant, primaryIssue?: string, goal?: string, clientMessage?: string): TextValidationResult {
  if (!text || text.trim().length < 10) {
    return { pass: false, issues: ['EMPTY_OUTPUT'], score: 0 }
  }

  const issues: ValidationIssue[] = []

  if (BANNED_PHRASES.some(p => p.test(text))) issues.push('BANNED_PHRASE')
  if (PERMISSION_PATTERNS.some(p => p.test(text))) issues.push('PERMISSION_SEEKING')
  if (LEGAL_TONE_PATTERNS.some(p => p.test(text))) issues.push('LEGAL_TONE')
  if (SOFT_WORD_PATTERNS.some(p => p.test(text))) issues.push('SOFT_LANGUAGE')
  if (LECTURING_PATTERNS.some(p => p.test(text))) issues.push('LECTURING')
  if (PLACEHOLDER_PATTERNS.some(p => p.test(text))) issues.push('PLACEHOLDER_TEXT')

  if (goal === 'ask_for_clarification') {
    if (!hasQuestion(text)) issues.push('NO_CLARIFICATION')
    if (hasVagueSubjectiveFeedback(clientMessage) && !hasChoiceBasedClarification(text)) {
      issues.push('NO_CLARIFICATION')
    }
  } else {
    if (goal === 'decline_politely') {
      if (/\b(if|when|once)\b.{0,40}\b(budget|available|confirmed|changes?|shifts?|opens? up)\b/i.test(text)) issues.push('UPSELL_LEAK')
      if (/\b(quote|proposal)\b/i.test(text)) issues.push('UPSELL_LEAK')
      if (/\bI('ll| will|can) (send|prepare|put together|scope|take on|handle)\b/i.test(text)) issues.push('UPSELL_LEAK')
      if (/\b(work|changes?|delivery|files?|project)\b.{0,50}\b(won'?t|will not|can'?t|cannot|doesn'?t|does not|proceed|move forward|continue|resume|released?)\b.{0,50}\b(payment|paid|clears?|confirmed|received)\b/i.test(text)) issues.push('GOAL_CONFLICT')
      if (/\b(once|after|when|until)\b.{0,40}\b(payment|paid|invoice|balance|clears?|confirmed|received)\b/i.test(text)) issues.push('GOAL_CONFLICT')
      if (!hasRefusal(text)) issues.push('GOAL_CONFLICT')
      if (!hasDeclineClosure(text)) issues.push('NO_NEXT_STEP')
    }

    if (goal === 'end_project') {
      const endSignals = analyzeEndProjectSignals(clientMessage)
      if (endSignals.conflictClose) {
        if (/\b(balance|outstanding|invoice|release)\b/i.test(text)) issues.push('JUSTIFICATION_LEAK')
        if (/\b(once|after|when|until)\b.{0,40}\b(payment|paid|invoice|balance|clears?|confirmed|received)\b/i.test(text)) issues.push('GOAL_CONFLICT')
        if (!endProjectReplyCoversSignals(text, clientMessage)) issues.push('GOAL_CONFLICT')
      } else if (/\b(scope|revision|balance|payment|outstanding|release)\b/i.test(text)) {
        issues.push('JUSTIFICATION_LEAK')
      }
    }

    if (goal === 'deescalate_tension') {
      const deescalationSignals = analyzeDeescalationSignals(clientMessage)
      const firstSentence = splitSentences(text)[0] ?? ''
      if (!/\b(understood|frustrat|i hear|i get|not (what|the (outcome|experience|result))|that'?s not (what|the))\b/i.test(firstSentence)) {
        issues.push('NO_ACKNOWLEDGMENT')
      }
      if (deescalationSignals.commercialRisk) {
        if (/\b(quote|pricing|proposal|estimate|budget)\b/i.test(text)) issues.push('ESCALATION_LEAK')
      } else if (/\b(scope|quote|budget|terms)\b/i.test(text)) {
        issues.push('ESCALATION_LEAK')
      }
      if (!deescalationReplyCoversSignals(text, clientMessage)) issues.push('NO_NEXT_STEP')

      // Fault-acceptance check: phrases that tacitly accept the client's framing as confirmed
      // fault — violates FACT ENFORCEMENT (uses facts not explicitly stated) and reads defensive.
      // Use neutral status framing instead ("what's been completed", "where things stand").
      if (/\b(what'?s causing the delay|what is causing the delay|why we'?re behind|why we are behind|what went wrong|where (we|things) went wrong|what'?s slowing (the|us) down|what'?s slowing progress|what is slowing progress|what'?s holding progress|what is holding progress|what'?s been slowing|what is slowing|what'?s been holding|what is holding)\b/i.test(text)) {
        issues.push('JUSTIFICATION_LEAK')
      }
    }

    const issue = normalizeIssue(primaryIssue)

    // Skip boundary/next-step requirements for goals that explicitly forbid them.
    // deescalate_tension forbids scope/budget/quote language entirely (see system prompt).
    // end_project uses closure language, not a "next step" structured around the issue.
    const skipBoundaryCheck = goal === 'deescalate_tension' || goal === 'end_project' || goal === 'decline_politely' || goal === 'ask_for_clarification'
    const skipNextStepCheck = goal === 'deescalate_tension' || goal === 'decline_politely'

    const expectationCadenceGoal = goal === 'set_expectations_clearly'
    const hasRequiredBoundary = expectationCadenceGoal ? hasExpectationBoundary(text) : hasBoundary(text, issue)
    const hasRequiredNextStep = expectationCadenceGoal ? hasExpectationNextStep(text) : hasNextStep(text, issue)

    if (expectationCadenceGoal && hasUnsupportedExpectationClaim(text)) issues.push('JUSTIFICATION_LEAK')
    if (expectationCadenceGoal && !expectationReplyCoversSignals(text, clientMessage)) issues.push('NO_NEXT_STEP')
    if (!skipBoundaryCheck && !hasRequiredBoundary) issues.push('NO_BOUNDARY')
    if (!skipNextStepCheck && !hasRequiredNextStep) issues.push('NO_NEXT_STEP')
    if (goal !== 'decline_politely' && isFragmented(text)) issues.push('FRAGMENTATION')

    if (tone === 'boundary-setting' && !skipBoundaryCheck) {
      const firstSentence = splitSentences(text)[0] ?? ''
      const firstSentenceHasBoundary = expectationCadenceGoal ? hasExpectationBoundary(firstSentence) : hasBoundary(firstSentence, issue)
      if (!firstSentenceHasBoundary) issues.push('NO_BOUNDARY')
      if (hasBoundaryItemListing(text)) issues.push('BOUNDARY_LISTING')
    }

    if (tone === 'firm') {
      if (splitSentences(text).length > 3) issues.push('TOO_LONG')
    }

    if (tone === 'diplomatic' && goal !== 'deescalate_tension') {
      const firstSentence = splitSentences(text)[0] ?? ''
      if (GENERIC_PHRASE_PATTERNS.some(p => p.test(firstSentence.trim()))) {
        issues.push('GENERIC')
      }

      // Enforce Diplomatic-required acknowledgment opener.
      // Skip for goals with their own opening rules (deescalate handled above; end_project / ask_for_clarification don't follow standard structure).
      // Fails when the first sentence is anything OTHER than an approved acknowledgment opener — not only when
      // it's a boundary statement. This catches generic non-ack openers ("Let me look at that...", "Regarding the...")
      // that previously slipped through.
      if (goal !== 'end_project' && goal !== 'ask_for_clarification') {
        const opensWithAck = DIPLOMATIC_ACK_PATTERNS.some(p => p.test(firstSentence.trim()))
        if (!opensWithAck) {
          issues.push('NO_DIPLOMATIC_ACK')
        }
      }
    }

    if (goal !== 'set_expectations_clearly' && !validateIssueAlignment(text, issue)) {
      issues.push('ISSUE_MISALIGNMENT')
    }
  }

  const uniqueIssues = [...new Set(issues)] as ValidationIssue[]
  const score = Math.max(0, 100 - uniqueIssues.length * SCORE_PER_ISSUE)

  // Critical issues hard-fail regardless of overall score.
  // Each of these breaks a load-bearing product promise (warmth, sendability, factual safety,
  // goal correctness). A single occurrence must trigger rewrite/regeneration, not pass with score 88.
  const HARD_FAIL_ISSUES: ValidationIssue[] = [
    'BANNED_PHRASE',          // global ban list — never sendable
    'LECTURING',              // condescending pattern — never sendable
    'BOUNDARY_LISTING',       // Boundary-setting must stay clipped and avoid listing each requested item
    'PLACEHOLDER_TEXT',       // bracketed/template placeholders are never sendable
    'GOAL_CONFLICT',          // selected goal must not drift into a different action
    'NO_BOUNDARY',            // boundary/payment/scope goals must state the controlled position
    'NO_NEXT_STEP',           // mandatory action path cannot be missing when the goal requires one
    'NO_DIPLOMATIC_ACK',      // Diplomatic without acknowledgment fails its variant promise
    'NO_CLARIFICATION',       // ask_for_clarification without a question is the whole goal failing
    'ESCALATION_LEAK',        // deescalate with scope/budget defeats the goal
    'JUSTIFICATION_LEAK',     // end_project with scope/payment defeats the goal
    'NO_ACKNOWLEDGMENT',      // deescalate without ack defeats the goal
    'UPSELL_LEAK',            // decline_politely with quote defeats the goal (already enforced for that goal below)
  ]

  const hasHardFail = uniqueIssues.some(i => HARD_FAIL_ISSUES.includes(i))
  const pass = !hasHardFail && score >= 80 && !(goal === 'decline_politely' && uniqueIssues.includes('UPSELL_LEAK'))
  return { pass, issues: uniqueIssues, score }
}
