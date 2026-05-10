import { describe, it, expect } from 'vitest'
import { validateText } from '@/lib/content-validator'
import { SYSTEM_PROMPT, buildRegeneratePrompt, buildRewritePrompt, buildStrictVariantPrompt, buildUserPrompt } from '@/lib/prompt-builder'
import { fallbackResult, runVariantPipeline } from '@/lib/pipeline'
import { buildFallbackResponse, displayIssueForGoal, goalToIssue, resolvePipelineIssue } from '@/app/api/generate/route'
import { analyzeDeescalationSignals, buildDeescalationReply } from '@/lib/deescalation-signals'

// ─────────────────────────────────────────────────────────────────────────────
// Regression tests for the cold-bias chain fixes.
// These cover: NO_DIPLOMATIC_ACK, deescalate_tension boundary skip,
// tone/goal-aware strict prompts, and lecturing pattern detection.
// ─────────────────────────────────────────────────────────────────────────────

describe('NO_DIPLOMATIC_ACK validator', () => {
  it('flags Diplomatic that opens directly with the boundary (no acknowledgment) AND hard-fails', () => {
    const text = 'The pricing update and testimonials are outside the agreed scope. I\'ll send a quote covering both.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('NO_DIPLOMATIC_ACK')
    expect(result.pass).toBe(false)
  })

  it('flags Diplomatic that opens with a generic non-ack non-boundary sentence (regression: previously slipped through)', () => {
    const text = 'Let me address each of those items individually. The pricing update is outside the agreed scope, so I\'ll send a quote.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('NO_DIPLOMATIC_ACK')
    expect(result.pass).toBe(false)
  })

  it('passes Diplomatic that opens with "Got it" acknowledgment', () => {
    const text = 'Got it — that\'s a clear list. The pricing update and testimonials are outside the agreed scope. I\'ll send a quote covering both.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('NO_DIPLOMATIC_ACK')
  })

  it('flags Diplomatic that opens with "Noted on those updates"', () => {
    const text = 'Noted on those updates. The requested changes are outside the agreed scope. I\'ll prepare a separate quote.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('NO_DIPLOMATIC_ACK')
    expect(result.pass).toBe(false)
  })

  it('passes Diplomatic that opens with "Thanks for sending these over"', () => {
    const text = 'Thanks for sending these over. The pricing update is outside the agreed scope. I\'ll send a quote shortly.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('NO_DIPLOMATIC_ACK')
  })

  it('passes approved conditional "I understand the concern" opener without GENERIC', () => {
    const text = 'I understand the concern. The pricing update is outside the agreed scope. I\'ll send a quote shortly.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('GENERIC')
    expect(result.issues).not.toContain('NO_DIPLOMATIC_ACK')
  })

  it('passes approved conditional frustration opener without GENERIC', () => {
    const text = 'I understand why that feels frustrating. The timeline still can\'t be moved at this stage. I\'ll send an updated schedule.'
    const result = validateText(text, 'diplomatic', 'timeline', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('GENERIC')
    expect(result.issues).not.toContain('NO_DIPLOMATIC_ACK')
  })

  it('flags standalone "I understand" as GENERIC', () => {
    const text = 'I understand. The pricing update is outside the agreed scope. I\'ll send a quote shortly.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('GENERIC')
  })

  it('does NOT fire NO_DIPLOMATIC_ACK on Firm variant (Firm forbids ack openers)', () => {
    const text = 'The pricing update is outside scope. I\'ll send a quote covering it.'
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('NO_DIPLOMATIC_ACK')
  })

  it('does NOT fire NO_DIPLOMATIC_ACK on Boundary-setting variant', () => {
    const text = 'That\'s outside scope. Quote follows.'
    const result = validateText(text, 'boundary-setting', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('NO_DIPLOMATIC_ACK')
  })

  it('does NOT fire NO_DIPLOMATIC_ACK on deescalate_tension goal (has its own opening rules)', () => {
    const text = 'I hear the frustration. What specifically isn\'t landing?'
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension')
    expect(result.issues).not.toContain('NO_DIPLOMATIC_ACK')
  })
})

describe('deescalate_tension boundary/next-step skip', () => {
  it('does NOT require boundary for deescalate_tension', () => {
    const text = 'I hear the frustration. What specifically isn\'t landing for you?'
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension')
    expect(result.issues).not.toContain('NO_BOUNDARY')
    expect(result.issues).not.toContain('NO_NEXT_STEP')
  })

  it('does not ask for more specifics when deescalating progress frustration', () => {
    const clientMessage = "I’m honestly getting frustrated. This is taking longer than expected, and I don’t understand why we’re not further along. I expected this to move faster."
    const text = 'I hear the frustration. Point me to where you feel things have stalled and I\'ll address it directly.'
    const result = validateText(text, 'firm', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(false)
  })

  it('passes deescalation that offers a status reset for progress frustration', () => {
    const clientMessage = "I’m honestly getting frustrated. This is taking longer than expected, and I don’t understand why we’re not further along. I expected this to move faster."
    const text = "I hear the frustration. I'll give you a clear status update on where things stand, what's been completed, and what happens next."
    const result = validateText(text, 'firm', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).not.toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(true)
  })

  it('still flags ESCALATION_LEAK if scope/budget mentioned in deescalation', () => {
    const text = 'I hear the frustration. Let\'s look at what\'s in scope and adjust the budget.'
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension')
    expect(result.issues).toContain('ESCALATION_LEAK')
  })

  it('pure deescalation still forbids scope/budget/quote/terms', () => {
    const clientMessage = "I'm frustrated with how this is going."
    const text = 'I hear the frustration. We can revisit the scope and terms so this moves forward.'
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).toContain('ESCALATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('deescalation with payment-after pressure uses mixed-risk handling and passes validation', () => {
    const clientMessage = "This is getting frustrating. Just finish the extra changes and I'll send payment after."
    const text = "Understood — I want to keep this clear and constructive. I can't continue with extra changes under payment-after terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).not.toContain('ESCALATION_LEAK')
    expect(result.issues).not.toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(true)
  })

  it('deescalation with unpaid extra work pressure uses mixed-risk handling and passes validation', () => {
    const clientMessage = "I'm annoyed this is taking so much discussion. Just add the extra pages and don't make this about scope."
    const text = "Understood. Work can't continue under those terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."
    const result = validateText(text, 'firm', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).not.toContain('ESCALATION_LEAK')
    expect(result.issues).not.toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(true)
  })

  it('mixed-risk deescalation does not allow quote or pricing language', () => {
    const clientMessage = "This is frustrating. Finish the extra changes and I'll pay after."
    const text = "Understood. Work can't continue under those terms. I'll send a quote and pricing for the extra changes."
    const result = validateText(text, 'firm', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).toContain('ESCALATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('still flags NO_ACKNOWLEDGMENT if first sentence does not acknowledge frustration', () => {
    const text = 'Let me look at the design and respond. I\'ll get back to you shortly.'
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension')
    expect(result.issues).toContain('NO_ACKNOWLEDGMENT')
  })

  it('does NOT require boundary for end_project', () => {
    const text = 'Understood. I\'ll close out the project and send a summary of what\'s been completed.'
    const result = validateText(text, 'diplomatic', 'other', 'end_project')
    expect(result.issues).not.toContain('NO_BOUNDARY')
  })

  it('end_project rejects generic closure when the client is pushing extra work after payment', () => {
    const clientMessage = "I donâ€™t see why this is such a big deal. Just finish the extra changes and Iâ€™ll send payment after. Iâ€™ve already explained what I need, so I donâ€™t want to keep discussing scope or milestones."
    const text = 'The project is now closed. I\'ll send over a completion summary and everything needed for handoff.'
    const result = validateText(text, 'firm', 'other', 'end_project', clientMessage)
    expect(result.issues).toContain('GOAL_CONFLICT')
    expect(result.pass).toBe(false)
  })

  it('end_project passes conflict-close copy for rejected scope/payment terms', () => {
    const clientMessage = "I donâ€™t see why this is such a big deal. Just finish the extra changes and Iâ€™ll send payment after. Iâ€™ve already explained what I need, so I donâ€™t want to keep discussing scope or milestones."
    const text = "I won't continue under those terms. I'm closing the project at this stage, and I'll send the completed work to date with a handoff summary."
    const result = validateText(text, 'firm', 'other', 'end_project', clientMessage)
    expect(result.issues).not.toContain('GOAL_CONFLICT')
    expect(result.pass, result.issues.join(', ')).toBe(true)
  })
})

describe('LECTURING pattern detection (hard-fail)', () => {
  it('flags "effort level doesn\'t change that" AND hard-fails', () => {
    const text = 'None of those are in scope. Effort level doesn\'t change that. I\'ll send a quote.'
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('LECTURING')
    expect(result.pass).toBe(false)
  })

  it('flags "complexity of the request doesn\'t" AND hard-fails', () => {
    const text = 'Those changes are outside scope. The complexity of the request doesn\'t change whether it\'s included. I\'ll send a quote.'
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('LECTURING')
    expect(result.pass).toBe(false)
  })

  it('flags stealth lecturing with "regardless of where the design stands" AND hard-fails', () => {
    const text = 'Those four items are outside the approved scope. The current brief doesn\'t cover them regardless of where the design stands. I\'ll send a quote for the additional work.'
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('LECTURING')
    expect(result.pass).toBe(false)
  })

  it('flags stealth lecturing with "no matter how finished the design is" AND hard-fails', () => {
    const text = 'Those changes are outside scope no matter how finished the design is. I\'ll send a quote.'
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('LECTURING')
    expect(result.pass).toBe(false)
  })

  it('passes clean text without lecturing', () => {
    const text = 'Those changes are outside scope. I\'ll send a quote covering them.'
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('LECTURING')
  })
})

describe('Hard-fail enforcement (regression: score-only pass let single critical issues through)', () => {
  it('BANNED_PHRASE alone hard-fails Firm even when score is 88', () => {
    const text = 'Sorry — those changes are outside scope. I\'ll send a quote.'
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('BANNED_PHRASE')
    expect(result.pass).toBe(false)
  })

  it('NO_CLARIFICATION alone hard-fails ask_for_clarification even when score is 88', () => {
    // No question mark, no question words ("what", "which"), no permission-seeking — just NO_CLARIFICATION.
    const text = 'I will review and respond shortly.'
    const result = validateText(text, 'diplomatic', 'other', 'ask_for_clarification')
    expect(result.issues).toContain('NO_CLARIFICATION')
    expect(result.pass).toBe(false)
  })

  it('ask_for_clarification rejects generic clarification for vague subjective feedback', () => {
    const clientMessage = "It doesn't feel premium enough. I'll know it when I see it."
    const text = 'Can you clarify what you mean?'
    const result = validateText(text, 'diplomatic', 'other', 'ask_for_clarification', clientMessage)
    expect(result.issues).toContain('NO_CLARIFICATION')
    expect(result.pass).toBe(false)
  })

  it('ask_for_clarification accepts choice-based clarification for vague subjective feedback', () => {
    const clientMessage = "It doesn't feel premium enough. I'll know it when I see it."
    const text = 'That gives me a general direction — should I focus on the structure, visuals, wording, or overall style?'
    const result = validateText(text, 'diplomatic', 'other', 'ask_for_clarification', clientMessage)
    expect(result.issues).not.toContain('NO_CLARIFICATION')
    expect(result.issues).not.toContain('NO_BOUNDARY')
    expect(result.pass).toBe(true)
  })

  it('ask_for_clarification does not over-penalize ordinary clarification', () => {
    const clientMessage = 'Can you change the second section?'
    const text = 'Which part of the second section should I adjust?'
    const result = validateText(text, 'diplomatic', 'other', 'ask_for_clarification', clientMessage)
    expect(result.pass).toBe(true)
  })

  it('ESCALATION_LEAK alone hard-fails deescalate_tension', () => {
    const text = 'I hear the frustration. Let\'s look at what\'s in scope and adjust the budget.'
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension')
    expect(result.issues).toContain('ESCALATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('JUSTIFICATION_LEAK alone hard-fails end_project', () => {
    const text = 'Understood. I\'ll close out the scope and confirm the payment balance.'
    const result = validateText(text, 'firm', 'other', 'end_project')
    expect(result.issues).toContain('JUSTIFICATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('NO_NEXT_STEP hard-fails when the selected goal requires an action path', () => {
    const text = 'Got it — thanks for sending this over. The pricing update is outside the agreed scope.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(false)
  })

  it('NO_BOUNDARY hard-fails when the selected goal requires a boundary', () => {
    const text = 'Got it — thanks for sending this over. I\'ll send a note shortly.'
    const result = validateText(text, 'diplomatic', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('NO_BOUNDARY')
    expect(result.pass).toBe(false)
  })

  it('decline_politely uses closure instead of a required next step', () => {
    const text = 'Understood. That falls outside the current scope and isn\'t something I can take on here. The agreed work continues as planned.'
    const result = validateText(text, 'diplomatic', 'scope', 'decline_politely')
    expect(result.issues).not.toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(true)
  })

  it('decline_politely allows refusal and closure without explicit scope boundary', () => {
    const text = "Understood. I'm not able to take that on here. The agreed work continues as planned."
    const result = validateText(text, 'diplomatic', 'scope', 'decline_politely')
    expect(result.issues).not.toContain('NO_BOUNDARY')
    expect(result.issues).not.toContain('NO_NEXT_STEP')
    expect(result.issues).not.toContain('GOAL_CONFLICT')
    expect(result.pass).toBe(true)
  })

  it('decline_politely fails without a clear refusal', () => {
    const text = 'Understood. The agreed work continues as planned.'
    const result = validateText(text, 'diplomatic', 'scope', 'decline_politely')
    expect(result.issues).toContain('GOAL_CONFLICT')
    expect(result.pass).toBe(false)
  })

  it('decline_politely fails without closure', () => {
    const text = "Understood. I'm not able to take that on here."
    const result = validateText(text, 'diplomatic', 'scope', 'decline_politely')
    expect(result.issues).toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(false)
  })

  it('decline_politely still fails when it offers a quote', () => {
    const text = "Understood. I'm not able to include that here, but I'll send a quote."
    const result = validateText(text, 'diplomatic', 'scope', 'decline_politely')
    expect(result.issues).toContain('UPSELL_LEAK')
    expect(result.pass).toBe(false)
  })

  it('decline_politely hard-fails payment-first language when the client mentions paying after extra work', () => {
    const text = 'The additional changes are outside the agreed scope, and work won\'t move forward until payment is received. Once payment clears, I\'ll confirm what continues.'
    const result = validateText(text, 'firm', 'payment', 'decline_politely')
    expect(result.issues).toContain('GOAL_CONFLICT')
    expect(result.pass).toBe(false)
  })

  it('BOUNDARY_LISTING hard-fails Boundary-setting when it lists three or more requested items', () => {
    const text = 'Those changes won\'t be folded into the current scope. The pricing update, testimonials, hero edits, and mobile adjustments are separate work. I\'ll send a standalone quote.'
    const result = validateText(text, 'boundary-setting', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('BOUNDARY_LISTING')
    expect(result.pass).toBe(false)
  })

  it('BOUNDARY_LISTING hard-fails Boundary-setting when it counts the client requests', () => {
    const text = 'Those four updates won\'t be folded into the current scope. I\'ll send a standalone quote.'
    const result = validateText(text, 'boundary-setting', 'scope', 'enforce_scope_boundary')
    expect(result.issues).toContain('BOUNDARY_LISTING')
    expect(result.pass).toBe(false)
  })

  it('allows clipped Boundary-setting wording that refers to requests collectively', () => {
    const text = 'Those changes won\'t be folded into the current scope. I\'ll send a standalone quote.'
    const result = validateText(text, 'boundary-setting', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('BOUNDARY_LISTING')
    expect(result.pass).toBe(true)
  })

  it('PLACEHOLDER_TEXT hard-fails bracketed template placeholders', () => {
    const clientMessage = "Iâ€™m honestly getting frustrated. This is taking longer than expected, and I donâ€™t understand why weâ€™re not further along. I expected this to move faster."
    const text = "I hear the frustration. Here's where things stand: [current stage], with [next milestone] as the immediate priority."
    const result = validateText(text, 'firm', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).toContain('PLACEHOLDER_TEXT')
    expect(result.pass).toBe(false)
  })
})

describe('buildStrictVariantPrompt — tone and goal awareness', () => {
  const baseCtx = {
    clientMessage: 'Can you add this extra page to the project?',
    primaryIssue: 'scope' as const,
  }

  it('Diplomatic strict prompt requires acknowledgment opener', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'diplomatic', goal: 'enforce_scope_boundary' })
    expect(prompt).toMatch(/brief.*acknowledgment/i)
    expect(prompt).toMatch(/MANDATORY first sentence/i)
  })

  it('Diplomatic strict prompt prioritizes explicit praise mirroring over generic openers', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'diplomatic', goal: 'enforce_scope_boundary' })
    expect(prompt).toMatch(/explicitly praises work/i)
    expect(prompt).toMatch(/Glad the \[work\] is landing well/i)
    expect(prompt).toMatch(/priority order/i)
  })

  it('Firm strict prompt forbids acknowledgment opener', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'firm', goal: 'enforce_scope_boundary' })
    expect(prompt).toMatch(/NO acknowledgment/)
    expect(prompt).toMatch(/Got it/) // appears in forbidden list
  })

  it('Boundary-setting strict prompt requires terminal register', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'boundary-setting', goal: 'enforce_scope_boundary' })
    expect(prompt).toMatch(/TERMINAL/i)
    expect(prompt).toMatch(/different REGISTER/i)
  })

  it('Boundary-setting strict prompt prefers terminal boundary wording', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'boundary-setting', goal: 'enforce_scope_boundary' })
    expect(prompt).toMatch(/terminal boundary wording/i)
    expect(prompt).toMatch(/won't be folded into the current scope/i)
    expect(prompt).toMatch(/isn't moving forward as part of this scope/i)
  })

  it('deescalate_tension goal does NOT mention boundary requirement (regardless of tone)', () => {
    const prompt = buildStrictVariantPrompt({
      ...baseCtx,
      clientMessage: "I'm frustrated with how this is going.",
      tone: 'firm',
      goal: 'deescalate_tension',
    })
    expect(prompt).toMatch(/acknowledge the client's frustration/i)
    expect(prompt).not.toMatch(/Open with a clear boundary/i)
    expect(prompt).toMatch(/Do NOT mention scope, budget/i)
  })

  it('deescalate_tension strict prompt handles progress frustration with a status reset', () => {
    const prompt = buildStrictVariantPrompt({
      ...baseCtx,
      tone: 'firm',
      goal: 'deescalate_tension',
      clientMessage: "I’m honestly getting frustrated. This is taking longer than expected, and I don’t understand why we’re not further along. I expected this to move faster.",
    })
    expect(prompt).toMatch(/slow progress \/ timeline frustration/i)
    expect(prompt).toMatch(/Do NOT ask them to point out what is stalled/i)
    expect(prompt).toMatch(/send where things stand, what has been completed, and what happens next/i)
    expect(prompt).toMatch(/Do NOT include placeholders like \[current stage\]/i)
    expect(prompt).toMatch(/placeholders like \[current stage\], \[next milestone\], \[specific next action\], or \[next checkpoint\]/i)
  })

  it('deescalate_tension strict prompt uses mixed-risk branch for payment-after pressure', () => {
    const prompt = buildStrictVariantPrompt({
      ...baseCtx,
      tone: 'diplomatic',
      goal: 'deescalate_tension',
      clientMessage: "This is frustrating. Just finish the extra changes and I'll send payment after.",
    })
    expect(prompt).toMatch(/mixed-risk de-escalation/i)
    expect(prompt).toMatch(/cannot continue under those terms/i)
    expect(prompt).toMatch(/what is complete, what remains, and the next controlled step/i)
    expect(prompt).toMatch(/Do NOT offer a quote, pricing, proposal, estimate, or paid path/i)
  })

  it('decline_politely strict prompt forbids quote/proposal language', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'diplomatic', goal: 'decline_politely' })
    expect(prompt).toMatch(/Do NOT offer a quote/i)
    expect(prompt).toMatch(/closure, not a path forward/i)
    expect(prompt).toMatch(/Do NOT turn this into a payment-first reply/i)
    expect(prompt).toMatch(/payment clears/i)
  })

  it('ask_for_clarification strict prompt requires a question, not a boundary', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'diplomatic', goal: 'ask_for_clarification' })
    expect(prompt).toMatch(/Do NOT enforce a boundary/i)
    expect(prompt).toMatch(/Ask one specific question/i)
    expect(prompt).toMatch(/choice-based question with 2.*4 generic dimensions/i)
    expect(prompt).toMatch(/layout, typography, color palette, or overall visual density/i)
  })

  it('end_project strict prompt includes normal closure guidance', () => {
    const prompt = buildStrictVariantPrompt({ ...baseCtx, tone: 'firm', goal: 'end_project' })
    expect(prompt).toMatch(/Use normal project closure/i)
    expect(prompt).toMatch(/handoff step/i)
  })

  it('end_project strict prompt adapts conflict closure for rejected scope/payment terms', () => {
    const prompt = buildStrictVariantPrompt({
      ...baseCtx,
      tone: 'firm',
      goal: 'end_project',
      clientMessage: "Just finish the extra changes and I'll send payment after. I don't want to keep discussing scope or milestones.",
    })
    expect(prompt).toMatch(/work cannot continue under those terms/i)
    expect(prompt).toMatch(/scope and payment terms/i)
    expect(prompt).toMatch(/completed work to date/i)
    expect(prompt).toMatch(/Do NOT discuss invoices, balances, payment collection/i)
  })
})

describe('SYSTEM_PROMPT targeted polish rules', () => {
  it('documents the core hierarchy before response structure', () => {
    expect(SYSTEM_PROMPT.indexOf('## CORE HIERARCHY')).toBeGreaterThan(-1)
    expect(SYSTEM_PROMPT.indexOf('## CORE HIERARCHY')).toBeLessThan(SYSTEM_PROMPT.indexOf('## RESPONSE STRUCTURE'))
    expect(SYSTEM_PROMPT).toMatch(/Selected goal controls the action/i)
    expect(SYSTEM_PROMPT).toMatch(/User\/adaptive preferences.*must never override goal, issue, tone, or factual constraints/i)
  })

  it('prioritizes mixed commercial risk over emotional heat', () => {
    expect(SYSTEM_PROMPT).toMatch(/Payment leverage \/ payment withholding/i)
    expect(SYSTEM_PROMPT).toMatch(/Scope expansion \/ unpaid extra work/i)
    expect(SYSTEM_PROMPT).toMatch(/Emotional heat modifies tone, but does not override the primary commercial risk/i)
  })

  it('prioritizes explicit praise mirroring for Diplomatic acknowledgments', () => {
    expect(SYSTEM_PROMPT).toMatch(/PRAISE/i)
    expect(SYSTEM_PROMPT).toMatch(/explicitly and unambiguously praises/i)
    expect(SYSTEM_PROMPT).toMatch(/Glad the \[work\] is landing well/i)
    expect(SYSTEM_PROMPT).toMatch(/Do NOT use when feedback is mixed, vague, or backhanded/i)
    expect(SYSTEM_PROMPT).toMatch(/If praise is paired with scope creep/i)
    expect(SYSTEM_PROMPT).toMatch(/do not let praise soften the commercial boundary/i)
  })

  it('instructs Boundary-setting to use terminal wording, not just neutral scope description', () => {
    expect(SYSTEM_PROMPT).toMatch(/Use terminal boundary wording/i)
    expect(SYSTEM_PROMPT).toMatch(/won't be folded into the current scope/i)
    expect(SYSTEM_PROMPT).toMatch(/won't be added to the current round/i)
    expect(SYSTEM_PROMPT).toMatch(/isn't moving forward as part of this scope/i)
  })

  it('forbids de-escalation status placeholders when exact project details are unknown', () => {
    expect(SYSTEM_PROMPT).toMatch(/Do NOT use bracketed placeholders for unknown status details/i)
    expect(SYSTEM_PROMPT).toMatch(/commit to sending the status update instead/i)
  })

  it('uses goal-specific final checks instead of requiring boundaries for every goal', () => {
    expect(SYSTEM_PROMPT).toMatch(/Goal-specific behavior controls the structure first/i)
    expect(SYSTEM_PROMPT).toMatch(/Boundary is required only for/i)
    expect(SYSTEM_PROMPT).toMatch(/If the goal does not require a boundary/i)
    expect(SYSTEM_PROMPT).toMatch(/set_expectations_clearly uses an expectation\/update step/i)
  })

  it('keeps user voice and adaptive hints subordinate to hierarchy', () => {
    expect(SYSTEM_PROMPT).toMatch(/hard stylistic constraint only within the limits/i)
    expect(SYSTEM_PROMPT).toMatch(/selected goal, primary issue, tone variant, and factual constraints/i)
    expect(SYSTEM_PROMPT).toMatch(/never override selected goal, primary issue, tone structure, or factual constraints/i)
  })

  it('resolves deliverables vocabulary contradiction with profession-natural guardrails', () => {
    expect(SYSTEM_PROMPT).toMatch(/unless the term is natural for the user's profession or explicitly present in the client message/i)
    expect(SYSTEM_PROMPT).toMatch(/Use niche vocabulary sparingly/i)
    expect(SYSTEM_PROMPT).toMatch(/do not imply unstated project details/i)
  })

  it('uses non-argumentative follow-up wording', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/respond to that logic explicitly/i)
    expect(SYSTEM_PROMPT).not.toMatch(/counter or acknowledge/i)
    expect(SYSTEM_PROMPT).toMatch(/Convert the pressure into a boundary statement/i)
    expect(SYSTEM_PROMPT).toMatch(/How long it takes does not change whether it is included/i)
    expect(SYSTEM_PROMPT).toMatch(/I'm not adding that to the current round/i)
  })

  it('distinguishes pure and mixed-risk de-escalation in the main system prompt', () => {
    expect(SYSTEM_PROMPT).toMatch(/Pure de-escalation/i)
    expect(SYSTEM_PROMPT).toMatch(/Mixed-risk de-escalation exception/i)
    expect(SYSTEM_PROMPT).toMatch(/may state that work\/conversation cannot continue under those terms/i)
    expect(SYSTEM_PROMPT).toMatch(/Do NOT offer quote\/pricing\/proposal\/estimate/i)
  })
})

describe('Regeneration and adaptive safety', () => {
  it('buildRegeneratePrompt preserves global banned phrase and factual safety rules', () => {
    const prompt = buildRegeneratePrompt(
      { response_text: 'Got it. The extra page is outside scope. I will send a quote.', strategy_summary: 'Hold scope boundary.' },
      'Make it warmer',
      'enforce_scope_boundary',
      'diplomatic',
      'designer',
      'Can you add another page?',
    )

    const payload = JSON.parse(prompt)
    expect(payload.rules).toContain('Global banned phrase rules still apply. Do NOT introduce apologies, "happy to", "no worries", permission-seeking, or acceptance of extra work')
    expect(payload.rules).toContain('Do NOT soften boundaries or weaken the selected goal')
    expect(payload.rules).toContain('Do NOT introduce invented praise, new pricing, new dates, new contract claims, or timeline claims not already present')
    expect(payload.rules).toContain('Preserve tone structure: Diplomatic keeps an approved short acknowledgment if the original had one; Firm and Boundary-setting must not gain warm or acknowledgment openers')
    expect(payload.rules).toContain('Regeneration instructions never override global banned phrase rules')
  })

  it('adaptive direct-opener hint keeps Diplomatic acknowledgment constraints', () => {
    const prompt = buildUserPrompt(
      {
        client_message: 'Can you add another page?',
        goal: 'enforce_scope_boundary',
        tone: 'diplomatic',
        length: 'medium',
        profession: 'designer',
        fact_toggles: { outside_scope: true, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false },
      },
      undefined,
      undefined,
      {
        micro_style: {
          prefers_compact_sentences: false,
          prefers_direct_openers: true,
          prefers_single_paragraph: false,
          prefers_explicit_next_step: false,
          boundary_style: 'matter_of_fact',
        },
      },
    )
    const payload = JSON.parse(prompt)
    expect(payload.micro_style_hints).toContain('Use the most direct opener allowed by the selected tone. For Diplomatic, keep the required brief acknowledgment but avoid emotional or warm framing.')
    expect(payload.micro_style_hints).not.toContain('Open directly without empathy framing.')
    expect(payload.micro_style_hints).not.toContain('Frame boundaries with relationship awareness.')
  })

  it('adaptive relationship-aware boundary hint appears only when explicit', () => {
    const prompt = buildUserPrompt(
      {
        client_message: 'Can you add another page?',
        goal: 'enforce_scope_boundary',
        tone: 'diplomatic',
        length: 'medium',
        profession: 'designer',
        fact_toggles: { outside_scope: true, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false },
      },
      undefined,
      undefined,
      {
        micro_style: {
          prefers_compact_sentences: false,
          prefers_direct_openers: false,
          prefers_single_paragraph: false,
          prefers_explicit_next_step: false,
          boundary_style: 'relationship_preserving',
        },
      },
    )
    const payload = JSON.parse(prompt)
    expect(payload.micro_style_hints).toContain('Frame boundaries with relationship awareness.')
  })
})

describe('Diplomatic opener routing prompt coverage', () => {
  const prompt = buildStrictVariantPrompt({
    clientMessage: 'Can you add one more page and move the launch up?',
    primaryIssue: 'scope',
    tone: 'diplomatic',
    goal: 'enforce_scope_boundary',
  })

  it('covers pure frustration and mixed frustration with payment or scope leverage', () => {
    expect(prompt).toMatch(/Pure frustration\/impatience\/disappointment[\s\S]*I understand why that feels frustrating/)
    expect(prompt).toMatch(/Frustration \+ scope\/payment pressure[\s\S]*Understood/)
  })

  it('covers vague feedback, praise with scope creep, and neutral lists', () => {
    expect(prompt).toMatch(/Vague\/subjective feedback[\s\S]*That gives me a general direction/)
    expect(SYSTEM_PROMPT).toMatch(/If praise is paired with scope creep/i)
    expect(prompt).toMatch(/Client sent a list[\s\S]*Got the list/)
  })

  it('routes mild concern, entitled demands, payment pressure, and direct scope pushes', () => {
    expect(prompt).toMatch(/Mild concern or reported issue[\s\S]*I understand the concern/)
    expect(prompt).toMatch(/Direct\/demanding\/scope push\/payment pressure[\s\S]*Understood/)
    expect(prompt).toMatch(/warm or grateful openers for aggressive or entitled clients/i)
  })
})

describe('Route-level fallback (regression: identical-text-for-all-3 + banned phrases)', () => {
  it('buildFallbackResponse produces three distinct per-tone texts (no string is identical to another)', () => {
    const result = buildFallbackResponse('enforce_scope_boundary')
    expect(result.variants).toHaveLength(3)

    const [diplomatic, firm, boundary] = result.variants
    expect(diplomatic.tone_variant).toBe('diplomatic')
    expect(firm.tone_variant).toBe('firm')
    expect(boundary.tone_variant).toBe('boundary-setting')

    // None can be identical (the original bug returned the same string for all 3)
    expect(diplomatic.response_text).not.toBe(firm.response_text)
    expect(firm.response_text).not.toBe(boundary.response_text)
    expect(diplomatic.response_text).not.toBe(boundary.response_text)
  })

  it('buildFallbackResponse contains no banned "happy to" in any variant for any goal', () => {
    const goals = ['enforce_scope_boundary', 'request_payment_before_continuing', 'decline_politely', 'deescalate_tension', 'end_project', 'ask_for_clarification', 'set_expectations_clearly', 'offer_paid_extension']
    for (const goal of goals) {
      const result = buildFallbackResponse(goal)
      for (const variant of result.variants) {
        expect(variant.response_text, `${goal}/${variant.tone_variant} contains banned "happy to"`).not.toMatch(/\bhappy to\b/i)
      }
    }
  })

  it('payment-goal fallbacks contain payment-condition language for all tones', () => {
    const result = buildFallbackResponse('request_payment_before_continuing')
    for (const variant of result.variants) {
      expect(variant.response_text).toMatch(/\bpayment\b/i)
    }
  })

  it('scope-goal fallbacks mention scope/quote for all tones', () => {
    const result = buildFallbackResponse('enforce_scope_boundary')
    for (const variant of result.variants) {
      expect(variant.response_text).toMatch(/\b(scope|quote|outside|separate)\b/i)
    }
  })

  it('set_expectations fallback without issue toggles uses cadence language instead of scope or quote language', () => {
    const result = buildFallbackResponse('set_expectations_clearly', { outside_scope: false, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false })
    for (const variant of result.variants) {
      expect(variant.response_text, `${variant.tone_variant} leaked scope fallback language`).not.toMatch(/\b(scope|quote|pricing|budget|proposal)\b/i)
      expect(variant.response_text).toMatch(/\b(update|updates|review|checkpoint)\b/i)
    }
  })

  it('route-level fallback variants pass deterministic text validation for every goal', () => {
    const cases = [
      { goal: 'enforce_scope_boundary', issue: 'scope' },
      { goal: 'offer_paid_extension', issue: 'scope' },
      { goal: 'request_payment_before_continuing', issue: 'payment' },
      { goal: 'set_expectations_clearly', issue: 'other', toggles: { outside_scope: false, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false } },
      { goal: 'set_expectations_clearly', issue: 'scope', toggles: { outside_scope: true, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false } },
      { goal: 'decline_politely', issue: 'scope' },
      { goal: 'deescalate_tension', issue: 'other' },
      { goal: 'end_project', issue: 'other' },
      { goal: 'ask_for_clarification', issue: 'other' },
    ]

    for (const c of cases) {
      const result = buildFallbackResponse(c.goal, c.toggles)
      for (const variant of result.variants) {
        const validation = validateText(variant.response_text, variant.tone_variant, c.issue, c.goal)
        expect(validation.pass, `${c.goal}/${variant.tone_variant} failed: ${validation.issues.join(', ')}`).toBe(true)
      }
    }
  })

  it('Diplomatic fallbacks for boundary-like goals open with approved acknowledgments', () => {
    const cases = [
      { goal: 'enforce_scope_boundary', toggles: undefined },
      { goal: 'offer_paid_extension', toggles: undefined },
      { goal: 'request_payment_before_continuing', toggles: undefined },
      { goal: 'set_expectations_clearly', toggles: { outside_scope: true, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false } },
      { goal: 'decline_politely', toggles: undefined },
    ]

    for (const c of cases) {
      const result = buildFallbackResponse(c.goal, c.toggles)
      const diplomatic = result.variants.find(v => v.tone_variant === 'diplomatic')
      expect(diplomatic).toBeTruthy()
      expect(diplomatic!.response_text).toMatch(/^(Got (it|the list)|Thanks for|Thank you for|Glad|Appreciate|Understood)/i)
    }
  })
})

describe('Deescalate fallback purity (regression: firm fallback contained "scope")', () => {
  it('deescalate fallback for all tones contains no scope/budget/quote/terms language', () => {
    for (const tone of ['diplomatic', 'firm', 'boundary-setting'] as const) {
      const fb = fallbackResult(tone, 'other', 'deescalate_tension')
      expect(fb.text, `${tone} deescalate fallback leaks enforcement language`).not.toMatch(/\b(scope|budget|quote|terms)\b/i)
    }
  })

  it('deescalate fallback for all tones contains acknowledgment of frustration', () => {
    for (const tone of ['diplomatic', 'firm', 'boundary-setting'] as const) {
      const fb = fallbackResult(tone, 'other', 'deescalate_tension')
      expect(fb.text, `${tone} deescalate fallback missing acknowledgment`).toMatch(/\b(hear|frustration|that's not)\b/i)
    }
  })

  it('deescalate fallback adapts progress frustration to status reset instead of asking for specifics', () => {
    const clientMessage = "I’m honestly getting frustrated. This is taking longer than expected, and I don’t understand why we’re not further along. I expected this to move faster."
    for (const tone of ['diplomatic', 'firm', 'boundary-setting'] as const) {
      const fb = fallbackResult(tone, 'other', 'deescalate_tension', clientMessage)
      expect(fb.text).toMatch(/status update|where things stand/i)
      // Neutral framing — accepts old phrasings (legacy) and new neutral framing.
      expect(fb.text).toMatch(/what'?s been completed|what is completed|what'?s in progress|what happens next|next step|slowing progress|holding progress/i)
      expect(fb.text).not.toMatch(/point me|send over|tell me specifically|specific points/i)
      // Fault-acceptance phrasings should NOT appear in fallbacks.
      expect(fb.text).not.toMatch(/what'?s causing the delay|why we'?re behind|what went wrong/i)
    }
  })
  it('deescalate fallback uses mixed-risk status reset for payment-after pressure without quote/pricing', () => {
    const clientMessage = "This is frustrating. Just finish the extra changes and I'll send payment after."
    for (const tone of ['diplomatic', 'firm', 'boundary-setting'] as const) {
      const fb = fallbackResult(tone, 'other', 'deescalate_tension', clientMessage)
      expect(fb.text).toMatch(/(can'?t|cannot|won'?t|will not|not).{0,60}(continue|continuing|move forward|proceed)/i)
      expect(fb.text).toMatch(/status update/i)
      expect(fb.text).not.toMatch(/\b(quote|pricing|proposal|estimate)\b/i)
      const validation = validateText(fb.text, tone, 'other', 'deescalate_tension', clientMessage)
      expect(validation.pass, `${tone} mixed-risk fallback failed: ${validation.issues.join(', ')}`).toBe(true)
    }
  })
})

describe('Deescalation commercial-risk signal detection', () => {
  it('detects refusal to discuss terms only with refusal cues', () => {
    expect(analyzeDeescalationSignals("I don't want to keep discussing scope or milestones.").refusalToDiscussTerms).toBe(true)
    expect(analyzeDeescalationSignals('No more payment discussion.').refusalToDiscussTerms).toBe(true)
    expect(analyzeDeescalationSignals('Stop bringing up the terms.').refusalToDiscussTerms).toBe(true)
    expect(analyzeDeescalationSignals('Stop bringing up scope.').refusalToDiscussTerms).toBe(true)
  })

  it('does not treat neutral discussion requests as refusal to discuss terms', () => {
    expect(analyzeDeescalationSignals("I'd like to discuss scope.").refusalToDiscussTerms).toBe(false)
    expect(analyzeDeescalationSignals('Can we discuss payment?').refusalToDiscussTerms).toBe(false)
    expect(analyzeDeescalationSignals("Let's talk about milestones.").refusalToDiscussTerms).toBe(false)
    expect(analyzeDeescalationSignals('I want to understand the terms.').refusalToDiscussTerms).toBe(false)
  })

  it('does not set scopePressure or commercialRisk for neutral discussion requests', () => {
    expect(analyzeDeescalationSignals("I'd like to discuss scope.").scopePressure).toBe(false)
    expect(analyzeDeescalationSignals("I'd like to discuss scope.").commercialRisk).toBe(false)
    expect(analyzeDeescalationSignals('Can we discuss payment?').commercialRisk).toBe(false)
    expect(analyzeDeescalationSignals("Let's talk about milestones.").scopePressure).toBe(false)
    expect(analyzeDeescalationSignals("Let's talk about milestones.").commercialRisk).toBe(false)
    expect(analyzeDeescalationSignals('I want to understand the terms.').commercialRisk).toBe(false)
  })

  it('still sets scopePressure and commercialRisk for real scope pressure', () => {
    expect(analyzeDeescalationSignals("Just add the extra pages and don't make this about scope.").scopePressure).toBe(true)
    expect(analyzeDeescalationSignals("Just add the extra pages and don't make this about scope.").commercialRisk).toBe(true)
    expect(analyzeDeescalationSignals("I don't want to keep discussing scope or milestones.").commercialRisk).toBe(true)
    expect(analyzeDeescalationSignals('Stop bringing up the terms.').commercialRisk).toBe(true)
  })

  it('Diplomatic mixed-risk fallback does not fabricate payment-after/extra-changes for refusal-only commercial risk', () => {
    const reply1 = buildDeescalationReply('diplomatic', 'Stop bringing up the terms.')
    expect(reply1).toMatch(/under those terms/i)
    expect(reply1).not.toMatch(/payment-after/i)
    expect(reply1).not.toMatch(/extra changes/i)

    const reply2 = buildDeescalationReply('diplomatic', "I don't want to keep discussing milestones.")
    expect(reply2).toMatch(/under those terms/i)
    expect(reply2).not.toMatch(/payment-after/i)
    expect(reply2).not.toMatch(/extra changes/i)
  })

  it('Diplomatic mixed-risk fallback uses specific wording when both payment leverage and scope pressure are present', () => {
    const clientMessage = "This is frustrating. Just finish the extra changes and I'll send payment after."
    const reply = buildDeescalationReply('diplomatic', clientMessage)
    expect(reply).toMatch(/extra changes/i)
    expect(reply).toMatch(/payment-after terms/i)
    const validation = validateText(reply, 'diplomatic', 'other', 'deescalate_tension', clientMessage)
    expect(validation.pass).toBe(true)
  })

  it('generic Diplomatic fallback passes validation for refusal-only commercial risk', () => {
    const clientMessage = 'Stop bringing up the terms.'
    const text = "Understood — I want to keep this clear and constructive. Work can't continue under those terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension', clientMessage)
    expect(result.issues).not.toContain('ESCALATION_LEAK')
    expect(result.issues).not.toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(true)
  })
})

describe('End-project conflict closure', () => {
  const conflictMessage = "I donâ€™t see why this is such a big deal. Just finish the extra changes and Iâ€™ll send payment after. Iâ€™ve already explained what I need, so I donâ€™t want to keep discussing scope or milestones."

  it('end_project fallback adapts to unpaid-extra-work pressure instead of generic wrap-up', () => {
    for (const tone of ['diplomatic', 'firm', 'boundary-setting'] as const) {
      const fb = fallbackResult(tone, 'other', 'end_project', conflictMessage)
      expect(fb.text).toMatch(/(can'?t|won'?t|not) (continue|continuing)|cannot continue/i)
      expect(fb.text).toMatch(/under those terms|scope and payment terms|additional changes/i)
      expect(fb.text).toMatch(/closing|project is closing|close the project/i)
      expect(fb.text).toMatch(/completed work|handoff summary|work to date/i)
      expect(fb.text).not.toMatch(/once payment|after payment|when payment|payment clears/i)
    }
  })

  it('normal end_project fallback remains a clean wrap-up', () => {
    const fb = fallbackResult('firm', 'other', 'end_project', 'I think we should end the project here.')
    expect(fb.text).toMatch(/close out the project|summary/i)
    expect(fb.text).not.toMatch(/scope and payment terms|under those terms/i)
  })

  it('repairs conflict-close end_project deterministically without fallback or spending pipeline budget', async () => {
    const budget = { remaining: 3 }
    const result = await runVariantPipeline(
      'The project is now closed. I will send over a completion summary and everything needed for handoff.',
      'boundary-setting',
      {
        tone: 'boundary-setting',
        clientMessage: conflictMessage,
        goal: 'end_project',
        primaryIssue: undefined,
      },
      budget,
    )

    expect(result.stage).toBe('rewrite')
    expect(result.text).toMatch(/not continuing under those terms/i)
    expect(result.text).toMatch(/project is closing/i)
    expect(result.text).toMatch(/completed work to date/i)
    expect(budget.remaining).toBe(3)
  })
})

describe('goalToIssue mapping', () => {
  it('maps enforce_scope_boundary to scope', () => {
    expect(goalToIssue('enforce_scope_boundary')).toBe('scope')
  })

  it('maps offer_paid_extension to scope', () => {
    expect(goalToIssue('offer_paid_extension')).toBe('scope')
  })

  it('maps request_payment_before_continuing to payment', () => {
    expect(goalToIssue('request_payment_before_continuing')).toBe('payment')
  })

  it('returns undefined for goals with dedicated fallback branches (decline, deescalate, end_project, ask_for_clarification)', () => {
    expect(goalToIssue('decline_politely')).toBeUndefined()
    expect(goalToIssue('deescalate_tension')).toBeUndefined()
    expect(goalToIssue('end_project')).toBeUndefined()
    expect(goalToIssue('ask_for_clarification')).toBeUndefined()
  })

  it('display issue follows selected dedicated goal instead of raw payment classification', () => {
    expect(displayIssueForGoal('decline_politely', undefined, 'payment')).toBe('decline')
    expect(displayIssueForGoal('end_project', undefined, 'payment')).toBe('project closure')
  })

  it('infers issue from fact toggles for set_expectations_clearly', () => {
    expect(goalToIssue('set_expectations_clearly', { outside_scope: false, revisions_used: false, payment_overdue: true, timeline_affected: false, keep_relationship: false, repeat_offender: false })).toBe('payment')
    expect(goalToIssue('set_expectations_clearly', { outside_scope: true, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false })).toBe('scope')
    expect(goalToIssue('set_expectations_clearly', { outside_scope: false, revisions_used: false, payment_overdue: false, timeline_affected: true, keep_relationship: false, repeat_offender: false })).toBe('timeline')
    expect(goalToIssue('set_expectations_clearly', { outside_scope: false, revisions_used: true, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false })).toBe('revision')
  })

  it('returns undefined for set_expectations_clearly with no relevant toggles', () => {
    expect(goalToIssue('set_expectations_clearly', { outside_scope: false, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false })).toBeUndefined()
  })
})

describe('set_expectations_clearly cadence handling', () => {
  const noIssueToggles = { outside_scope: false, revisions_used: false, payment_overdue: false, timeline_affected: false, keep_relationship: false, repeat_offender: false }
  const cadenceCtx = {
    tone: 'diplomatic' as const,
    clientMessage: 'Can you send me updates whenever you make changes?',
    goal: 'set_expectations_clearly',
    primaryIssue: undefined,
  }
  const detailedCadenceMessage = "Hey, I just had another thought. Could you send me a quick update at the end of each day with what changed, what you’re working on next, and anything you’re unsure about? Also, if you’re making design decisions, can you run them by me first before applying them? I just want to avoid surprises and make sure we stay aligned."

  it('ignores unsupported classifier issue when the selected goal is cadence expectations', () => {
    expect(resolvePipelineIssue('set_expectations_clearly', noIssueToggles, 'scope creep')).toBeUndefined()
  })

  it('strict regeneration prompt uses communication expectations instead of scope boundaries', () => {
    const prompt = buildStrictVariantPrompt(cadenceCtx)
    expect(prompt).toMatch(/communication expectations/i)
    expect(prompt).toMatch(/Client-specific expectation asks/i)
    expect(prompt).toMatch(/every individual change/i)
    expect(prompt).toMatch(/generic template/i)
    expect(prompt).toMatch(/Do NOT mention scope, budget, quote, pricing, proposal, or payment/i)
    expect(prompt).toMatch(/Do NOT say work is on schedule, mention planned check-ins, use "Noted on the check-in", say feedback gets incorporated, mention included revision rounds, or offer to scope out a collaboration structure/i)
    expect(prompt).not.toMatch(/send quote|prepare proposal|share timing/i)
  })

  it('set_expectations_clearly uses expectation-specific prompt path even with a detected primary issue', () => {
    const prompt = buildStrictVariantPrompt({ ...cadenceCtx, primaryIssue: 'scope' })
    expect(prompt).toMatch(/communication expectations/i)
    expect(prompt).toMatch(/Detected primary issue: scope/i)
    expect(prompt).toMatch(/not as a scope\/payment enforcement reply/i)
    expect(prompt).not.toMatch(/Write a single Diplomatic reply for a freelancer responding/i)
  })

  it('strict regeneration prompt preserves detailed daily update and preapproval asks', () => {
    const prompt = buildStrictVariantPrompt({ ...cadenceCtx, clientMessage: detailedCadenceMessage })
    expect(prompt).toMatch(/end-of-day\/daily update request/i)
    expect(prompt).toMatch(/what changed, what is next, and open questions/i)
    expect(prompt).toMatch(/major direction changes before applying them/i)
    expect(prompt).toMatch(/alignment concern/i)
  })

  it('rewrite prompt repairs NO_BOUNDARY and NO_NEXT_STEP toward cadence language', () => {
    const prompt = buildRewritePrompt('I will keep you posted.', 'diplomatic', ['NO_BOUNDARY', 'NO_NEXT_STEP'], cadenceCtx)
    expect(prompt).toMatch(/updates happen at clear review points/i)
    expect(prompt).toMatch(/next update once this round is ready for review/i)
    expect(prompt).not.toMatch(/scope\/budget boundary|quote\/pricing\/timing/i)
  })

  it('passes update-cadence copy without requiring scope language', () => {
    const text = "Updates will happen at clear review points, not after every change. I'll send the next update once this round is ready for review."
    const result = validateText(text, 'boundary-setting', undefined, 'set_expectations_clearly')
    expect(result.issues).not.toContain('NO_BOUNDARY')
    expect(result.issues).not.toContain('NO_NEXT_STEP')
    expect(result.issues).not.toContain('ISSUE_MISALIGNMENT')
    expect(result.pass).toBe(true)
  })

  it('does not let generic cadence copy pass when the client asked for daily update contents and preapproval', () => {
    const text = "Updates will happen at clear review points, not after every individual change. That keeps the process focused. I'll send the next update once this round is ready for review."
    const result = validateText(text, 'firm', undefined, 'set_expectations_clearly', detailedCadenceMessage)
    expect(result.issues).toContain('NO_NEXT_STEP')
    expect(result.pass).toBe(false)
  })

  it('flags unsupported schedule and collaboration-structure claims for cadence expectations', () => {
    const text = "Noted on both. Work is progressing on schedule, and I'll share an update at the next planned check-in. If closer involvement is a priority, I can scope out a collaboration structure that works for both of us."
    const result = validateText(text, 'diplomatic', undefined, 'set_expectations_clearly')
    expect(result.issues).toContain('JUSTIFICATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('flags unsupported revision-round claims for cadence expectations', () => {
    const text = "Updates go out at set review points, not after every individual change. Feedback runs through the two included revision rounds. I'll send the next update once this round is ready for review."
    const result = validateText(text, 'firm', undefined, 'set_expectations_clearly')
    expect(result.issues).toContain('JUSTIFICATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('flags formal check-in and feedback-incorporation claims for cadence expectations', () => {
    const text = "Noted on the check-in. Updates go out at review points, not after individual changes — that's when feedback gets incorporated. I'll send the next update once this round is ready for review."
    const result = validateText(text, 'diplomatic', undefined, 'set_expectations_clearly')
    expect(result.issues).toContain('JUSTIFICATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('cadence fallback templates validate without fragmentation', () => {
    for (const tone of ['diplomatic', 'firm', 'boundary-setting'] as const) {
      const result = fallbackResult(tone, undefined, 'set_expectations_clearly')
      const validation = validateText(result.text, tone, undefined, 'set_expectations_clearly')
      expect(validation.issues, `${tone} cadence fallback issues`).not.toContain('FRAGMENTATION')
      expect(validation.pass, `${tone} cadence fallback failed: ${validation.issues.join(', ')}`).toBe(true)
    }
  })

  it('repairs cadence expectation shape deterministically without falling back or spending pipeline budget', async () => {
    const budget = { remaining: 3 }
    const result = await runVariantPipeline(
      'I will keep you updated.',
      'boundary-setting',
      { ...cadenceCtx, tone: 'boundary-setting' },
      budget,
    )

    expect(result.stage).toBe('rewrite')
    expect(result.text).toMatch(/Updates will happen at clear review points, not after every change/i)
    expect(result.text).toMatch(/next update once this round is ready for review/i)
    expect(budget.remaining).toBe(3)
  })

  it('repairs unsupported cadence process claims deterministically', async () => {
    const budget = { remaining: 3 }
    const result = await runVariantPipeline(
      "Noted on the check-in. Updates go out at review points, not after individual changes — that's when feedback gets incorporated. I'll send the next update once this round is ready for review.",
      'diplomatic',
      cadenceCtx,
      budget,
    )

    expect(result.stage).toBe('rewrite')
    expect(result.text).toMatch(/^Thanks for checking in/)
    expect(result.text).not.toMatch(/Noted on the check-in|feedback gets incorporated/i)
    expect(budget.remaining).toBe(3)
  })

  it('repairs detailed cadence requests with message-specific expectations instead of static review-point copy', async () => {
    const budget = { remaining: 3 }
    const result = await runVariantPipeline(
      "Updates will happen at clear review points, not after every individual change. That keeps the process focused. I'll send the next update once this round is ready for review.",
      'diplomatic',
      { ...cadenceCtx, clientMessage: detailedCadenceMessage },
      budget,
    )

    expect(result.stage).toBe('rewrite')
    expect(result.text).toMatch(/end-of-day updates/i)
    expect(result.text).toMatch(/what changed, what is next, and any open questions/i)
    expect(result.text).toMatch(/major direction changes before applying them/i)
    expect(result.text).not.toMatch(/^Thanks for checking in\. I'll send updates at clear review points/i)
    expect(budget.remaining).toBe(3)
  })
})

describe('A1 — Diplomatic over-explanation guard', () => {
  it('SYSTEM_PROMPT bans speculative justification clauses after the boundary', () => {
    expect(SYSTEM_PROMPT).toMatch(/Do not add a second clause that explains, justifies, or speculates about WHY the boundary exists/i)
    expect(SYSTEM_PROMPT).toMatch(/each require their own scope and timeline/i)
  })

  it('Diplomatic strict prompt forbids speculative justification clauses', () => {
    const prompt = buildStrictVariantPrompt({
      clientMessage: 'Add these things please.',
      primaryIssue: 'scope',
      tone: 'diplomatic',
      goal: 'enforce_scope_boundary',
    })
    expect(prompt).toMatch(/speculative justification clauses/i)
  })
})

describe('A2 — Firm count-quantification ban', () => {
  it('SYSTEM_PROMPT instructs Firm not to count or quantify client requests', () => {
    expect(SYSTEM_PROMPT).toMatch(/Do not count or quantify the client'?s requests/i)
    expect(SYSTEM_PROMPT).toMatch(/no "those four items"/i)
  })

  it('Firm strict prompt forbids counting requests', () => {
    const prompt = buildStrictVariantPrompt({
      clientMessage: 'Add these four things please.',
      primaryIssue: 'scope',
      tone: 'firm',
      goal: 'enforce_scope_boundary',
    })
    expect(prompt).toMatch(/counting the client'?s requests/i)
  })
})

describe('A3 — Scoped "is required" LEGAL_TONE detection', () => {
  it('flags "Payment is required" as LEGAL_TONE in Boundary-setting', () => {
    const text = "Payment is required before anything else moves forward. I'll send a status update once it clears."
    const result = validateText(text, 'boundary-setting', 'payment', 'request_payment_before_continuing')
    expect(result.issues).toContain('LEGAL_TONE')
  })

  it('flags "Deposit is required" as LEGAL_TONE', () => {
    const text = "Deposit is required before delivery. I'll send the files once it clears."
    const result = validateText(text, 'firm', 'payment', 'request_payment_before_continuing')
    expect(result.issues).toContain('LEGAL_TONE')
  })

  it('does NOT flag natural English uses of "required" outside payment domain', () => {
    const text = "The design required three rounds of review. I'll send the next iteration shortly."
    const result = validateText(text, 'firm', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('LEGAL_TONE')
  })
})

describe('B2 — BOUNDARY_LISTING catches "Both X and Y" patterns', () => {
  it('flags "Both the strategy calls and the competitor breakdown are separate work" in Boundary-setting', () => {
    const text = "Those additions won't be folded into the current scope. Both the strategy calls and the competitor breakdown are separate work — I'll send a quote."
    const result = validateText(text, 'boundary-setting', 'scope', 'offer_paid_extension')
    expect(result.issues).toContain('BOUNDARY_LISTING')
    expect(result.pass).toBe(false)
  })

  it('does NOT flag natural "Both options work" without scope nouns', () => {
    const text = "Those changes won't be folded into the current scope. I'll send a separate quote."
    const result = validateText(text, 'boundary-setting', 'scope', 'enforce_scope_boundary')
    expect(result.issues).not.toContain('BOUNDARY_LISTING')
  })
})

describe('B3 — deescalate fault-acceptance phrasing detection', () => {
  it('flags "what\'s causing the delay" as JUSTIFICATION_LEAK', () => {
    const text = "I hear the frustration. I'll send a status update — where things stand, what's causing the delay, and what's next."
    const result = validateText(text, 'firm', 'other', 'deescalate_tension')
    expect(result.issues).toContain('JUSTIFICATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('flags "why we\'re behind" as JUSTIFICATION_LEAK', () => {
    const text = "That's not the experience I want either. I'll explain why we're behind and what happens next."
    const result = validateText(text, 'diplomatic', 'other', 'deescalate_tension')
    expect(result.issues).toContain('JUSTIFICATION_LEAK')
    expect(result.pass).toBe(false)
  })

  it('passes neutral framing using "what\'s been completed"', () => {
    const text = "I hear the frustration. I'll send a status update on where things stand, what's been completed, and what happens next."
    const result = validateText(text, 'firm', 'other', 'deescalate_tension')
    expect(result.issues).not.toContain('JUSTIFICATION_LEAK')
  })

  it('SYSTEM_PROMPT instructs neutral framing for progress frustration', () => {
    expect(SYSTEM_PROMPT).toMatch(/what has been completed/i)
    expect(SYSTEM_PROMPT).toMatch(/Do NOT say "what'?s causing the delay"/i)
  })
})
