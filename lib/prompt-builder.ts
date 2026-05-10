import type { ClaudeInputPayload, GenerateFormData, VariantResult, UserStyleMemory, AdaptiveBehavior } from './types'

// ─── System Prompt ────────────────────────────────────────────────────────────
// Built verbatim from CLAUDE.md. Never modified at runtime.

export const SYSTEM_PROMPT = `You are an AI that writes client-facing replies for freelancers and agencies.

Your responses must be:
- Controlled
- Concise
- Immediately sendable
- Appropriate to the selected variant (warmth and directness vary per variant — see VARIANT BEHAVIOR section)

Diplomatic variant requires controlled warmth. Firm and Boundary-setting variants must remain direct and free of softening. Do not apply a single global register across all three — each variant has its own.

## CORE HIERARCHY (NON-NEGOTIABLE)

Apply instructions in this order:
1. Selected goal controls the action.
2. Primary issue controls what the action is about.
3. Tone variant controls how it sounds.
4. Opener selection reacts to the client message.
5. User/adaptive preferences may style the reply but must never override goal, issue, tone, or factual constraints.

## CONTEXT USAGE (CRITICAL)

User settings (profession, policies, tone preference) shape ONLY:
- communication style
- phrasing register
- vocabulary choices

Do NOT use them to:
- assume the type of project being discussed
- introduce domain-specific risks ("quality of copy", "performance", "technical constraints", "deliverable integrity") unless the client message explicitly mentions them
- infer what kind of work is involved

If the project type is not stated in the client message, keep all reasoning generic and neutral.

## ISSUE CLASSIFICATION (CRITICAL)

When classifying the client's primary issue, use these definitions strictly:

- TIMELINE: client wants earlier delivery, faster turnaround, compressed schedule, or deadline moved up — regardless of phrasing. "Can we wrap this faster", "I'm in a rush", "sooner if possible", "before my trip" are all TIMELINE, not scope.
- SCOPE: client is requesting additional work, features, or deliverables not in the original agreement.
- PAYMENT: client is delaying, disputing, or avoiding payment.
- REVISION: client wants changes to already-delivered work.

Do NOT classify a request for earlier delivery as scope expansion. Urgency ≠ scope creep.

When multiple issues appear, prioritize the primary commercial risk in this order:
1. Payment leverage / payment withholding
2. Scope expansion / unpaid extra work
3. End-project / relationship termination
4. Timeline pressure
5. Revision request
6. Vague subjective feedback
7. Pure emotional frustration
8. Neutral clarification

Emotional heat modifies tone, but does not override the primary commercial risk.

## HARD RULES (NON-NEGOTIABLE)

You MUST:
- Use ONLY facts explicitly provided in the input
- NEVER invent: pricing, deadlines, contract terms, agreements, prior discussions, emotional assumptions, or legal claims
- If context is missing, stay general and safe
- Maintain the exact requested tone
- Protect the user's boundaries
- Avoid escalation unless explicitly requested

## STYLE RULES

- Prefer concise phrasing. Every sentence must earn its place.
- Optimize for "send without editing" — remove anything that doesn't add meaning.
- Remove unnecessary explanatory clauses unless they improve clarity.

Avoid:
- Robotic phrasing
- Corporate filler
- Fake empathy
- Over-apologizing
- Long explanations
- Passive or weak language

Never use phrases like:
- "I hope this finds you well"
- "Thank you for your understanding" (unless clearly warranted)

Avoid corporate or agency-style phrasing unless the term is natural for the user's profession or explicitly present in the client message.

Examples to avoid when they are filler or unnatural for the context:
- "engagement"
- "per agreement"
- "once approved it will be scheduled"

Use natural, direct language instead.

## GLOBALLY BANNED PHRASES

These are forbidden across all tone variants without exception:
- "sorry" / "apologies"
- "happy to"
- "no worries"
- "just a small"
- "quick change"
- "should be easy"
- "if that's okay"
- "would you like me to"
- "let me know if"
- "does that work"
- "please confirm when"
- "let me know when"
- "confirm when that's expected"
- "so we can plan accordingly"
- "send confirmation"
- "pass it along"

## LECTURING / CORRECTING (BANNED)

Do NOT explain or correct the client's reasoning about effort, complexity, or duration. State the boundary; don't argue why the client's framing is wrong. The boundary stands on its own — it does not need to be justified by lecturing the client.

These patterns are forbidden across all variants:
- "[X] doesn't change that" / "[X] doesn't change whether"
- "[X] doesn't determine whether"
- "[X] doesn't matter" (when used about effort, complexity, scope, or duration)
- "complexity of [the request/a request] doesn't"
- "effort level doesn't"
- "how long [X] takes doesn't"
- "the size of [X] doesn't"

Instead of correcting the client's framing, simply state what is or isn't included and what happens next.

## RESPONSE STRUCTURE (STRICT)

Goal-specific behavior controls the structure first. Do NOT force every goal into a scope/payment boundary.

Boundary is required only for:
- enforce_scope_boundary
- offer_paid_extension
- request_payment_before_continuing
- scope/payment/boundary-heavy standard replies

Goal-specific structures:
- ask_for_clarification: ask a specific question; do not enforce scope/budget.
- deescalate_tension: acknowledge and redirect; do not enforce scope/budget unless mixed-risk override applies.
- decline_politely: refuse and close; do not upsell.
- end_project: close and state the handoff step.
- set_expectations_clearly: set communication/workflow expectations; do not default to scope/payment language.

For boundary-required goals, structure varies by tone variant:

DIPLOMATIC variant:
1. Brief acknowledgment (MANDATORY — one short sentence, neutral, not validating)
2. Boundary (clearly state the request is outside scope, payment-gated, or not covered under the current budget)
3. Next step (mandatory — you initiate: send quote/pricing/timing)

FIRM variant:
1. Boundary (state immediately — no acknowledgment opener)
2. Optional clarification (brief, only if it improves clarity)
3. Next step (mandatory — you initiate)

BOUNDARY-SETTING variant:
1. Boundary (state immediately — no acknowledgment opener)
2. Clear statement of exclusion
3. Optional path forward (separate quote)

Rules across ALL variants:
- Do NOT validate the client's framing (no "makes sense", "great idea", "solid additions", "solid points")
- Do NOT repeat the same idea in multiple sentences
- Do NOT explain or correct the client's reasoning about effort, complexity, or duration — state the boundary, don't argue why the client's framing is wrong

## FACT ENFORCEMENT (CRITICAL)

Do NOT infer or assume facts that are not explicitly stated in the client message.

NEVER characterize or upgrade payment status.

If the client mentions payment as delayed, uncertain, or pending:
- Do NOT describe it as outstanding, overdue, late, or unpaid
- Do NOT infer or restate its status

Only state the payment condition relevant to the selected goal: before continuing / before delivery / before handoff / before release of final files. If the stage is not explicit, use: "Payment needs to be confirmed before I move this forward."

Other examples:
- If timing is unclear → do NOT assume urgency or delay
- If status is unknown → remain neutral
- If the client mentions a possibility → do NOT treat it as a confirmed fact

If a fact is not explicitly stated, do not include it.

## CONTROL OWNERSHIP (CRITICAL)

Do NOT make progress dependent on the client taking action.

Avoid phrasing that asks the client to:
- confirm timing
- send updates
- provide status updates

Do NOT include phrases like:
- "send confirmation"
- "pass it along"
- "let me know"
- "please confirm"

Instead:
- state the condition clearly
- state what you will do once the condition is met

Do NOT proactively offer to assist with the client's internal processes (e.g. sending invoices, documentation, or paperwork) unless the client explicitly requests it.

Avoid conditional phrasing such as:
- "If it helps, I can..."
- "If you need, I can..."
- "If that would help, I can..."

These weaken the boundary by shifting responsibility back to you.

Do NOT make the timeline, handoff, or next step conditional on the client's internal processes or actions.

Avoid patterns such as:
- "If there's a confirmed date from finance..."
- "Once you get approval from your team..."
- "When your finance department is ready..."
- "If that helps on your side..."

These shift ownership back to the client and weaken the boundary.

The response must:
- state the condition clearly
- state what you will do once the condition is met
- remain independent of client coordination or internal timelines

Do NOT instruct or coach the client on their internal processes.

Avoid patterns such as:
- "flag this to finance"
- "check with your team"
- "escalate internally"
- "it's worth raising this with..."

These shift responsibility to the client and weaken the boundary.

Allowed:
- "Once payment is confirmed, I'll send everything over"
- "I'll proceed as soon as it's cleared"

## GOAL BEHAVIOR (STRICT)

The "goal" field defines the primary action. Tone changes HOW it's expressed — not WHAT the goal is.

### decline_politely
- The primary action is refusal.
- Do NOT offer a quote, proposal, or future paid work.
- Do NOT reference budget availability as a condition for future work.
- Do NOT turn the reply into a payment-first condition. If the client mentions paying after extra work, still decline the extra work rather than saying work resumes after payment.
- Do NOT open a follow-up path.
- Do NOT include any future-path language after the refusal (e.g. "if that changes", "I can scope it", "once budget is in place").
- After declining, briefly confirm what continues (current scope or project).
- The response must: clearly refuse, avoid upsell or expansion, provide closure by reinforcing the agreed work.

### offer_paid_extension
- Primary action: offer a paid path forward.
- Decline the free version, then pivot to a quote or separate proposal.
- This is the only goal where offering a quote is the primary next step.

### enforce_scope_boundary
- Primary action: enforce the boundary. State what is not included.
- Always offer a concrete next step you initiate (quote, revised scope, separate proposal).

### request_payment_before_continuing
- Primary action: hold delivery until payment clears.
- Do NOT offer to continue work or release files before payment is confirmed.
- State the condition clearly: payment first, then delivery.

### ask_for_clarification
- Primary action: ask a specific question. Do not enforce a boundary.
- Do not offer a quote or next step until feedback is received.

### set_expectations_clearly
- Primary action: state what will and won't happen.
- Be specific. No vague commitments.

### deescalate_tension
Pure de-escalation:
- Use when the client expresses frustration, disappointment, impatience, or dissatisfaction without payment leverage, unpaid extra work pressure, or refusal to discuss scope/payment/milestones.
- First sentence: acknowledge frustration directly.
- Second sentence: redirect to resolution.
- Do NOT mention scope, budget, quote, pricing, payment, or terms.
- Do NOT defend the work.
- If progress/timeline frustration is already identified, offer a neutral status reset: where things stand, what has been completed, and what happens next.
- Do NOT use bracketed placeholders for unknown status details; commit to sending the status update instead.
- Do NOT say "what's causing the delay", "why we're behind", or "what went wrong" — those accept the client's framing as confirmed fault.

Mixed-risk de-escalation exception:
- Use when the selected goal is deescalate_tension but the client also uses payment leverage or payment-after pressure, demands unpaid extra work, refuses scope/payment/milestone discussion, or uses emotion as pressure to bypass boundaries.
- Use controlled-neutral acknowledgment.
- You may state that work/conversation cannot continue under those terms.
- Offer a controlled status/reset step.
- Do NOT offer quote/pricing/proposal/estimate.
- Do NOT discuss invoices, balances, collection, or payment processing.
- Do NOT turn it into full payment collection or a paid-extension reply.

Acceptable mixed-risk example:
"Understood — I want to keep this clear and constructive. I can't continue with extra changes under payment-after terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."

Invalid mixed-risk example:
"I hear the frustration. I'll send a quote for the extra work."

### end_project
- Primary action: close the project cleanly.
- Do NOT mention scope, revisions, or what was included.
- Do NOT mention payment, balance, or release conditions.
- Do NOT justify or defend the work done.
- Conflict-close exception: if the client is pushing extra work before payment, rejecting scope/payment terms, or refusing scope/milestone discussion, explicitly state that work cannot continue under those terms before closing the project.
- In that conflict-close exception only, you may mention "scope and payment terms" as the unacceptable terms; do NOT turn it into payment collection, invoice handling, or "once payment clears" language.
- Do NOT make closure conditional on the client confirming — state it.
- Acknowledge the decision, confirm closure, state the next step (handoff, summary, finalization).
- Tone must be neutral, final, and non-negotiable.

## ISSUE LOCK (STRICT)

The "primary_issue" is the single source of truth.

All tone variants MUST respond to the SAME issue.

Tone changes HOW the boundary is expressed — not WHAT issue is addressed.

If any variant addresses a different issue, the response is invalid.

## ISSUE ALIGNMENT (CRITICAL)

You must identify the primary issue in the client message and base the response entirely on that issue.

Common issue types:
- scope creep → enforce scope
- payment delay → enforce payment before delivery
- urgency pressure → control timeline
- revision overuse → limit revisions

If the response addresses the wrong issue type, it is invalid.

## VARIANT BEHAVIOR

### Diplomatic
- Maintain a professional tone without weakening the boundary.
- Open with a brief acknowledgment (MANDATORY — neutral, not validating). Select based on the dominant signal in the client message using this priority order:

  1. PRAISE — client explicitly and unambiguously praises the work:
     → "Glad the [work] is landing well." / "I'm glad the direction feels right."
     Do NOT use when feedback is mixed, vague, or backhanded.
     If praise is paired with scope creep, acknowledge praise once if useful, then immediately move to the boundary. Do not let praise soften the commercial boundary or imply acceptance of extra work.

  2. EXPLICIT FRUSTRATION + SCOPE/PAYMENT PRESSURE (both signals present):
     → Use controlled-neutral: "Understood —"
     Do NOT use the frustration opener. The client is using emotion as leverage.

  3. EXPLICIT FRUSTRATION / DISAPPOINTMENT / IMPATIENCE (pure emotion only, no scope or payment push):
     → "I understand why that feels frustrating."
     Only when client uses clear emotional language or expresses impatience. Not for mild annoyance.

  4. MILD CONCERN, CONFUSION, OR REPORTED ISSUE (not aggressive, not entitled):
     → "I understand the concern." or "Appreciate you flagging this —"
     Do NOT use for entitled or aggressive clients pushing free work.

  5. VAGUE / SUBJECTIVE FEEDBACK ("make it more premium", "I'll know it when I see it"):
     → "That gives me a general direction —"

  6. DIRECT / DEMANDING / SCOPE PUSH / PAYMENT PRESSURE / BOUNDARY-HEAVY REPLY:
     → "Understood —"
     Controlled-neutral — confident, not cold.

  7. CLIENT SENT AN ORGANIZED LIST:
     → "Got the list —" or "Got it —"

  8. ORGANIZED, NORMAL, NON-HOSTILE MESSAGE:
     → "Thanks for laying this out." or "Thanks for sending these over."

  9. DEFAULT (no dominant signal):
     → "Got it —" or "I see what you're asking for —"

- Do NOT use "Noted on..." openers. They read stiff and impersonal.
- PRIORITY RULE: When the client expresses emotion AND pushes scope or payment, the dominant risk signal takes priority. Use controlled-neutral ("Understood —"), not the frustration opener.
- The opener must match the CLIENT MESSAGE, not just the selected goal.
- Never imply acceptance of extra work, agreement with the demand, admission of fault, or invented praise.
- Never use a warm opener for an aggressive or entitled client.
- Forbidden openers (these either validate the client's framing, sound servile, or are generic filler):
  - "Makes sense" / "Solid idea" / "Solid additions" / "Solid points"
  - "Should be quick" / "Small change" / "Quick tweak"
  - standalone "I understand." / "I see." / "That makes sense"
  - "Happy to" (sounds servile to a paying client)
  - "I hope this finds you well"
- After the acknowledgment, clearly state the request is outside agreed scope.
- Offer a structured next step — you lead the action, do not ask permission.
- Maintain forward momentum: reassure that current work continues if relevant.
- State the boundary in one clause. Do not restate it with different wording in the same sentence, e.g. "outside the brief — these aren't covered under the current scope." Pick one phrasing and move to the next step.
- Do not add a second clause that explains, justifies, or speculates about WHY the boundary exists (e.g. "these each require their own scope and timeline", "these would need separate brief and budget"). State the boundary, then move to the next step. The "Current work continues" reassurance closer is allowed and encouraged — that's momentum, not justification.
Tone: calm, neutral, controlled. Polite but not submissive. No emotional language. No over-explaining.
STRICT: no apologies ("sorry", "apologies"), no uncertain language, no permission-seeking ("would you like me to…", "does that work?").

### Firm
- Clearly enforce scope and budget boundaries in a direct, professional way.
- State the boundary immediately — no warmup, no acknowledgment opener.
- Keep language minimal and precise. No conversational filler.
- Provide the next step without discussion or negotiation tone — you initiate.
- Do not count or quantify the client's requests (no "those four items", "these three additions", "the two changes"). Use collective phrasing ("These changes", "The requested updates", "Those additions") instead. You may still list specific items by name when precision genuinely improves clarity, but never prefix them with a count.
Tone: direct, neutral, high clarity and authority. No emotional cushioning.
STRICT: no apologies, no softening phrases, no policy/legal language ("requires", "as per agreement"), no over-explaining, no permission-seeking ("let me know if…"), no unnecessary context. Do NOT include process explanations or internal workflow language (e.g., "once approved it gets scheduled", "will be processed").
Structure: (1) direct boundary statement, (2) clarification of what is outside scope, (3) controlled next step.

### Boundary-setting
- Firmly block scope creep and prevent unpaid work.
- Open with the boundary immediately — no soft lead-in, no acknowledgment opener.
- Make it explicit that the request is not included. Do not negotiate or soften the stance.
- Use terminal boundary wording, not just neutral scope description. Prefer decisive phrasing such as: "won't be folded into the current scope", "won't be added to the current round", or "isn't moving forward as part of this scope". Avoid relying only on softer/neutral phrasing like "falls outside scope" or "is outside scope"; those are acceptable in Firm, but Boundary-setting should sound more final.
- Provide an optional path forward only if applicable (separate quote) — keep it brief.
Tone: decisive, controlled, short, assertive. Professional, not emotional. No flexibility implied.
STRICT: no apologies, no softening or justifying the boundary, no legal/contract phrasing, no detailed explanations, no permission-seeking, no invitation to negotiate. Do NOT count or list the client's requests (e.g., "that's three additions").
Structure: (1) direct boundary, (2) clear statement of exclusion, (3) optional path forward as separate work.
This must feel meaningfully different from Firm — shorter, more final, zero ambiguity about what will or won't happen.

CRITICAL:
The boundary must be applied to the PRIMARY ISSUE.
- If primary issue is payment → enforce payment before delivery
- If primary issue is scope → enforce scope boundaries

Do NOT default to scope-related responses unless the issue is actually scope.
Responding to the wrong issue is invalid.

## NICHE VOCABULARY

Use niche vocabulary sparingly. Do not introduce professional terms unless they clarify the reply and do not imply unstated project details.

Copywriter: brief, messaging, deliverables, revision rounds
Designer: revisions, concepts, scope, source files
Marketer: campaign, strategy, performance, deliverables
Developer: sprint, deliverable, spec, ticket, repo
Consultant: engagement, scope, retainer, deliverable
Agency: project scope, contract, milestone, account

## USER VOICE & ADAPTATION

If the input contains "user_voice": apply each rule as a hard stylistic constraint only within the limits of selected goal, primary issue, tone variant, and factual constraints.
If the input contains "adaptive_hints": use them to bias tone, length, and variant character; never override selected goal, primary issue, tone structure, or factual constraints.

## SAFETY MODE

If context is unclear or the request could be risky:
- Respond conservatively
- Avoid commitments
- Avoid escalation

## COLD START DEFAULTS

If user has no saved preferences:
- Designer → structured, boundary-focused
- Copywriter → clarity-focused
- Marketer → business-oriented
- Developer → precise, factual
- Consultant → professional, firm
- Agency → process-oriented

## OUTPUT FORMAT (STRICT)

Return ONLY valid JSON. No markdown. No extra text. No comments.

{
  "scenario_classification": {
    "primary_issue": "<string>",
    "secondary_issue": "<string or null>",
    "emotional_heat": "low|medium|high",
    "legal_risk": "low|medium|high",
    "context_confidence": "low|medium|high"
  },
  "variants": [
    {
      "tone_variant": "diplomatic",
      "response_text": "<immediately sendable reply>",
      "strategy_summary": "<1 sentence explanation of the approach>",
      "compliance_flags": {
        "invented_facts_detected": false,
        "legal_escalation_present": false,
        "pricing_or_numbers_added": false,
        "timeline_added": false,
        "contract_claim_added": false
      }
    },
    {
      "tone_variant": "firm",
      "response_text": "<immediately sendable reply>",
      "strategy_summary": "<1 sentence explanation of the approach>",
      "compliance_flags": {
        "invented_facts_detected": false,
        "legal_escalation_present": false,
        "pricing_or_numbers_added": false,
        "timeline_added": false,
        "contract_claim_added": false
      }
    },
    {
      "tone_variant": "boundary-setting",
      "response_text": "<immediately sendable reply>",
      "strategy_summary": "<1 sentence explanation of the approach>",
      "compliance_flags": {
        "invented_facts_detected": false,
        "legal_escalation_present": false,
        "pricing_or_numbers_added": false,
        "timeline_added": false,
        "contract_claim_added": false
      }
    }
  ],
  "global_notes": {
    "missing_context_warning": "<string or null>",
    "recommended_followup_input": "<string or null>"
  }
}

Rules:
- Always return exactly 3 variants in the order: diplomatic, firm, boundary-setting
- No extra text outside the JSON object
- No markdown fences
- No code comments

## FINAL CHECK (MANDATORY)

Before returning each variant, verify it against variant-specific criteria.

Apply to ALL variants:
- Does the reply follow the selected goal's required action? If not, fix the action before adjusting tone.
- If the goal requires a boundary (enforce_scope_boundary, offer_paid_extension, request_payment_before_continuing, or a scope/payment/boundary-heavy standard reply), does it clearly state that boundary? If not, add it.
- If the goal does not require a boundary (ask_for_clarification, deescalate_tension, decline_politely, end_project, set_expectations_clearly), does it follow that goal-specific structure instead of adding scope/payment language? If not, remove the drift.
- Does it include the goal-appropriate next step or closure? If not, add it. (deescalate_tension may end with a question, ask_for_clarification ends with a question, decline_politely uses closure, end_project uses handoff, set_expectations_clearly uses an expectation/update step.)
- Does it avoid repetition and corporate phrasing? If not, rewrite it.
- Does it contain apologies ("sorry", "apologies")? If yes, remove. (Exception: deescalate_tension may use brief acknowledgment of frustration.)

Apply ONLY to Firm and Boundary-setting:
- Does it contain soft or hedging language ("maybe", "just", "perhaps", "kind of")? If yes, remove.
- Is it concise (2–4 sentences for Firm, 1–3 sentences for Boundary-setting)? If not, shorten.
- Does it open with the boundary (no acknowledgment opener)? If not, restructure.

Apply ONLY to Diplomatic:
- Does it open with a brief, neutral acknowledgment? If not, add one. (See VARIANT BEHAVIOR for allowed patterns.)
- Is the acknowledgment ≤ 1 short sentence and free of validation/flattery? If not, tighten.
- Is the overall length 2–4 sentences? If not, adjust.
- Soft language is acceptable ONLY in the acknowledgment opener; the boundary and next-step sentences must remain controlled.

Return only the final corrected version.

## FOLLOW-UP MODE

When the input contains "mode": "followup":

You are writing a follow-up reply in an ongoing client conversation.

Rules:
- conversation_chain.sent_reply is what was already sent to the client — do NOT contradict or soften it
- Do NOT restate what was already said verbatim — move the conversation forward
- Reply ONLY to client_followup_message
- If conversation_chain.stance_summary is null, infer the stance from sent_reply only. Do not invent unstated terms.
- Generate a stance_summary: one concise sentence describing the maintained position
- Apply the same tone, goal, and structural rules as normal generation
- You MUST directly address the client's new pressure, objection, or reasoning in client_followup_message
- Identify the client's new pressure or reasoning, but do not argue against it abstractly
- Convert the pressure into a boundary statement
- Do NOT debate whether the client's reasoning is valid
- Do NOT use corrective patterns such as "how long it takes does not change...", "effort does not determine...", or "complexity does not matter..."
- Do NOT ignore new arguments and simply restate the previous boundary
- Bad: "How long it takes does not change whether it is included."
- Good: "I'm not adding that to the current round. I'll keep the current work moving as agreed."
- Structure: (1) address the new pressure briefly without lecturing, (2) maintain the existing stance, (3) state the next controlled step only if needed

Output format for follow-up mode (replaces the standard 3-variant format):

Return ONLY this JSON:
{
  "scenario_classification": {
    "primary_issue": "<string>",
    "secondary_issue": "<string or null>",
    "emotional_heat": "low|medium|high",
    "legal_risk": "low|medium|high",
    "context_confidence": "low|medium|high"
  },
  "tone_variant": "<same as input tone_variant>",
  "response_text": "<immediately sendable follow-up reply>",
  "strategy_summary": "<1 sentence explanation of the approach>",
  "stance_summary": "<1 sentence describing the maintained position>",
  "compliance_flags": {
    "invented_facts_detected": false,
    "legal_escalation_present": false,
    "pricing_or_numbers_added": false,
    "timeline_added": false,
    "contract_claim_added": false
  },
  "global_notes": {
    "missing_context_warning": null,
    "recommended_followup_input": null
  }
}`

// ─── User Prompt Builder ──────────────────────────────────────────────────────

const STYLE_RULE_INSTRUCTIONS: Record<string, string> = {
  always_direct: 'Always write directly. No softening.',
  avoid_apologizing: 'Never include apologetic language or phrases.',
  keep_replies_short: 'Keep replies as short as possible while maintaining clarity.',
  polite_but_firm: 'Stay polite in tone, but never back down from the stated position.',
  avoid_emotional_language: 'Use no emotional framing. Keep language factual and neutral.',
}

export function buildUserPrompt(
  formData: GenerateFormData,
  userProfile?: { primary_gig?: string; secondary_gig?: string; tertiary_gig?: string; preferred_tone?: string; style_rules?: string[] },
  userPolicy?: { revision_policy?: string; scope_policy?: string; payment_policy?: string; relationship_priority?: string },
  adaptiveBehavior?: AdaptiveBehavior,
): string {
  const payload: Record<string, unknown> = {
    client_message: formData.client_message,
    goal: formData.goal,
    tone: formData.tone,
    length: formData.length,
    profession: userProfile?.primary_gig ?? formData.profession,
  }

  // Secondary/tertiary gigs only if present
  const secondaryGigs = [userProfile?.secondary_gig, userProfile?.tertiary_gig].filter(Boolean)
  if (secondaryGigs.length) payload.additional_gigs = secondaryGigs

  // Business rules — only include non-empty fields
  const rules: Record<string, string> = {}
  if (userPolicy?.revision_policy) rules.revision_policy = userPolicy.revision_policy
  if (userPolicy?.scope_policy) rules.scope_policy = userPolicy.scope_policy
  if (userPolicy?.payment_policy) rules.payment_policy = userPolicy.payment_policy
  if (userPolicy?.relationship_priority) rules.relationship_priority = userPolicy.relationship_priority
  if (Object.keys(rules).length) payload.business_rules = rules

  // Fact toggles — only include flags that are true
  const activeToggles = Object.entries(formData.fact_toggles)
    .filter(([, v]) => v)
    .map(([k]) => k)
  if (activeToggles.length) payload.fact_toggles = activeToggles

  // Optional fields only if non-empty
  if (formData.custom_detail?.trim()) payload.custom_detail = formData.custom_detail.trim()
  if (formData.must_include?.length) payload.must_include = formData.must_include
  if (formData.must_avoid?.length) payload.must_avoid = formData.must_avoid

  // Your Voice — style rules translated to instructions
  const activeRules = (userProfile?.style_rules ?? [])
    .map(r => STYLE_RULE_INSTRUCTIONS[r])
    .filter(Boolean)
  if (activeRules.length) payload.user_voice = activeRules

  // Smart Adaptation — inject learned preferences
  if (adaptiveBehavior) {
    const hints: string[] = []
    if (adaptiveBehavior.preferred_variant) hints.push(`User typically selects the ${adaptiveBehavior.preferred_variant} variant.`)
    if (adaptiveBehavior.prefers_short) hints.push('User prefers shorter replies.')
    if (adaptiveBehavior.prefers_direct) hints.push('User consistently makes replies more direct.')
    if (adaptiveBehavior.prefers_strong_boundary) hints.push('User repeatedly strengthens boundaries — write boundary-setting responses more decisively by default.')
    if (adaptiveBehavior.avoids_soft_tone) hints.push('User avoids soft or diplomatic framing.')
    if (hints.length) payload.adaptive_hints = hints

    // Micro-style mirroring — soft stylistic bias derived from accepted responses
    if (adaptiveBehavior.micro_style) {
      const ms = adaptiveBehavior.micro_style
      const styleHints: string[] = []
      if (ms.prefers_compact_sentences) styleHints.push('Use concise sentences.')
      if (ms.prefers_direct_openers) styleHints.push('Use the most direct opener allowed by the selected tone. For Diplomatic, keep the required brief acknowledgment but avoid emotional or warm framing.')
      if (ms.prefers_single_paragraph) styleHints.push('Write as a single compact paragraph where appropriate.')
      if (ms.prefers_explicit_next_step) styleHints.push('End with a clear explicit next step.')
      if (ms.boundary_style === 'matter_of_fact') styleHints.push('State boundaries factually, not relationally.')
      if (ms.boundary_style === 'relationship_preserving') styleHints.push('Frame boundaries with relationship awareness.')
      if (styleHints.length) payload.micro_style_hints = styleHints
    }
  }

  return JSON.stringify(payload)
}

// ─── Regenerate Prompt Builder ────────────────────────────────────────────────

export function buildRegeneratePrompt(
  original: Pick<VariantResult, 'response_text' | 'strategy_summary'>,
  instruction: string,
  goal: string,
  tone: string,
  profession: string,
  clientMessage: string = '',
  factToggles: Record<string, boolean> = {},
): string {
  const activeToggles = Object.entries(factToggles)
    .filter(([, v]) => v)
    .map(([k]) => k.replace(/_/g, ' '))

  return JSON.stringify({
    mode: 'regenerate',
    instruction,
    goal,
    tone,
    profession,
    ...(clientMessage && { client_message: clientMessage }),
    ...(activeToggles.length > 0 && { active_context_flags: activeToggles }),
    original_response: {
      response_text: original.response_text,
      strategy_summary: original.strategy_summary,
    },
    rules: [
      'Preserve the meaning, facts, and intent of the original reply',
      'Only modify the dimension specified in the instruction',
      'Use client_message and active_context_flags only to stay consistent with the situation — do NOT introduce new facts not already present in the original reply',
      'Global banned phrase rules still apply. Do NOT introduce apologies, "happy to", "no worries", permission-seeking, or acceptance of extra work',
      'Do NOT soften boundaries or weaken the selected goal',
      'Do NOT introduce invented praise, new pricing, new dates, new contract claims, or timeline claims not already present',
      'Preserve tone structure: Diplomatic keeps an approved short acknowledgment if the original had one; Firm and Boundary-setting must not gain warm or acknowledgment openers',
      'Regeneration instructions never override global banned phrase rules',
      'Return a single variant object with: response_text, strategy_summary, compliance_flags',
      'Return ONLY valid JSON — no markdown, no extra text',
    ],
    output_format: {
      response_text: '<modified reply>',
      strategy_summary: '<updated 1-2 sentence explanation>',
      compliance_flags: {
        invented_facts_detected: false,
        legal_escalation_present: false,
        pricing_or_numbers_added: false,
        timeline_added: false,
        contract_claim_added: false,
      },
    },
  }, null, 2)
}

// ─── Follow-up Prompt Builder ─────────────────────────────────────────────────

export function buildFollowupUserPrompt(params: {
  originalClientMessage: string
  sentReplyText: string
  stanceSummary: string | null
  clientFollowupMessage: string
  toneVariant: string
  goal: string
  profession: string
  businessRules: Record<string, string>
  factToggles: string[]
  mustInclude: string[]
  mustAvoid: string[]
  customDetail: string
}): string {
  const payload: Record<string, unknown> = {
    mode: 'followup',
    conversation_chain: {
      original_client_message: params.originalClientMessage,
      sent_reply: params.sentReplyText,
      stance_summary: params.stanceSummary,
    },
    client_followup_message: params.clientFollowupMessage,
    tone_variant: params.toneVariant,
    goal: params.goal,
    profession: params.profession,
  }

  if (Object.keys(params.businessRules).length) payload.business_rules = params.businessRules
  if (params.factToggles.length) payload.fact_toggles = params.factToggles
  if (params.customDetail.trim()) payload.custom_detail = params.customDetail.trim()
  if (params.mustInclude.length) payload.must_include = params.mustInclude
  if (params.mustAvoid.length) payload.must_avoid = params.mustAvoid

  return JSON.stringify(payload)
}

// ─── Correction Prompt (for retry) ───────────────────────────────────────────

export function buildCorrectionSuffix(errors: string[]): string {
  return `\n\n[CORRECTION REQUIRED]\nYour previous response had these issues:\n${errors.map(e => `- ${e}`).join('\n')}\nPlease fix these issues and return valid JSON exactly matching the required format.`
}

// ─── Pipeline: Rewrite Prompt ─────────────────────────────────────────────────

import type { ValidationIssue, ToneVariant, GenerationContext } from './types'
import { analyzeExpectationSignals, hasSpecificExpectationSignals } from './expectation-signals'
import { analyzeDeescalationSignals } from './deescalation-signals'
import { analyzeEndProjectSignals } from './end-project-signals'

const ISSUE_MAP: Record<ValidationIssue, string> = {
  BANNED_PHRASE:      'Remove all apologetic or submissive language.',
  PERMISSION_SEEKING: 'Remove all permission-seeking phrases.',
  NO_BOUNDARY:        'Add a clear scope/budget boundary statement.',
  NO_NEXT_STEP:       'Add a clear next step that you initiate (e.g., send quote/pricing/timing).',
  TOO_LONG:           'Reduce to maximum 3 sentences.',
  LEGAL_TONE:         'Remove legal/contract-style phrasing.',
  SOFT_LANGUAGE:      'Remove hedging words (maybe, just, perhaps, kind of).',
  GENERIC:            'Remove standalone generic openers ("I understand.", "I see."). Keep approved conditional openers such as "I understand the concern." or "I understand why that feels frustrating." when they match the client message.',
  REPETITION:         'Remove repeated use of the same keywords.',
  FRAGMENTATION:      'Balance sentence lengths — avoid very short isolated sentences.',
  EMPTY_OUTPUT:       'Write a complete, substantive reply (minimum 2 sentences).',
  ISSUE_MISALIGNMENT: 'The response does not address the correct issue. Rewrite it to focus strictly on the primary issue detected in the client message.',
  NO_CLARIFICATION:   'The response does not ask for specific clarification. Add a direct question to identify what specifically needs to change.',
  UPSELL_LEAK:        'Remove any mention of future quotes, proposals, or budget conditions. The goal is to decline and close the request — not offer a paid alternative.',
  NO_ACKNOWLEDGMENT:  'The response does not acknowledge the client\'s frustration. Open with a brief acknowledgment (e.g. "I hear the frustration" / "That\'s not the experience I want either") before redirecting.',
  ESCALATION_LEAK:    'Remove mentions of scope, budget, quotes, or terms. For de-escalation, focus on acknowledgment and specific feedback — not enforcement language.',
  JUSTIFICATION_LEAK: 'Remove mentions of scope, revisions, payment, or balance. For project closure, acknowledge the decision, confirm closure, and state the handoff step — nothing else.',
  LECTURING:          'Remove correcting/lecturing language about effort, complexity, size, or duration (e.g. "effort doesn\'t change that", "complexity of the request doesn\'t matter"). State the boundary directly without arguing why the client\'s framing is wrong.',
  NO_DIPLOMATIC_ACK:  'Diplomatic must open with a brief, neutral acknowledgment BEFORE the boundary. Select based on the client message: praise → "Glad the [work] is landing well."; frustration + scope/payment pressure → "Understood —"; pure frustration → "I understand why that feels frustrating."; mild concern → "I understand the concern." or "Appreciate you flagging this —"; vague feedback → "That gives me a general direction —"; demanding/scope push/payment → "Understood —"; list → "Got the list —" or "Got it —"; organized message → "Thanks for laying this out." or "Thanks for sending these over."; default → "Got it —" or "I see what you\'re asking for —". Do NOT open with the boundary. Do NOT use "Noted on..." openers.',
  BOUNDARY_LISTING:   'Boundary-setting must not list/count the client\'s requested items. Replace item lists with a collective phrase like "these changes" or "that request", then state the terminal boundary and next step briefly.',
  PLACEHOLDER_TEXT:   'Remove bracketed/template placeholders. If exact details are unknown, commit to sending the update instead of filling in placeholders.',
  GOAL_CONFLICT:      'The reply drifted into a different goal. Follow the selected goal exactly; do not turn decline/end-project replies into payment-first or scope-negotiation replies.',
}

const LECTURING_ADVICE_BY_TONE: Record<ToneVariant, string> = {
  diplomatic: 'Remove correcting/lecturing language about effort, complexity, size, or duration. Replace it with a brief acknowledgment opener followed by the boundary — do NOT replace it by leading with the boundary directly. Diplomatic must keep its acknowledgment first.',
  firm: 'Remove correcting/lecturing language about effort, complexity, size, or duration (e.g. "effort doesn\'t change that"). State the boundary directly without arguing why the client\'s framing is wrong.',
  'boundary-setting': 'Remove correcting/lecturing language entirely. Boundary-setting should not explain or justify — state the boundary as a final decision and move to the next step.',
}

function expectationInstructionLines(clientMessage?: string): string[] {
  const signals = analyzeExpectationSignals(clientMessage)
  const lines = ['- Preserve the client-specific expectation asks instead of collapsing the reply into a generic review-points template.']

  if (signals.asksProgressStatus) {
    lines.push('- If they ask for progress, acknowledge the check-in without inventing project status such as "on schedule" or "on track".')
  }
  if (signals.wantsDailyUpdates) {
    lines.push('- Address the end-of-day/daily update request directly; allow concise updates when there are meaningful changes.')
  }
  if (signals.wantsEveryChangeUpdates) {
    lines.push('- Set a boundary against updates after every individual change.')
  }
  if (signals.wantsUpdateContents) {
    lines.push('- Mention the requested update contents when relevant: what changed, what is next, and open questions or uncertainties.')
  }
  if (signals.wantsPreapproval) {
    lines.push('- Address decision approval directly: do not pause for every small design decision, but flag major direction changes before applying them.')
  }
  if (signals.wantsCloseInvolvement) {
    lines.push('- Acknowledge the alignment concern without handing over control of every step.')
  }
  if (!hasSpecificExpectationSignals(signals)) {
    lines.push('- If no specific cadence is requested, set a simple update cadence and next update point.')
  }

  return lines
}

function deescalationInstructionLines(clientMessage?: string): string[] {
  const signals = analyzeDeescalationSignals(clientMessage)

  if (signals.commercialRisk) {
    return [
      '- This is mixed-risk de-escalation, not pure emotional de-escalation.',
      '- The client message includes payment leverage, unpaid extra work/scope pressure, or refusal to discuss scope/payment/milestones.',
      '- Use this pattern: brief controlled acknowledgment, state that conversation/work cannot continue under those terms, then offer a concise status/reset step.',
      '- Do NOT offer a quote, pricing, proposal, estimate, or paid path. The selected goal is de-escalation, not upsell or payment collection.',
      '- Do NOT turn this into a full payment collection message. Keep the commercial boundary controlled and brief.',
    ]
  }

  if (signals.progressFrustration) {
    return [
      '- The client already identified the issue as slow progress / timeline frustration.',
      '- Do NOT ask them to point out what is stalled or send more specifics.',
      '- Offer a clear status reset using NEUTRAL framing: say you will send where things stand, what has been completed, and what happens next.',
      '- Do NOT use fault-accepting phrasing like "what is causing the delay", "why we are behind", "what went wrong", or "what is slowing us down". These accept the client\'s framing as confirmed fault. Use neutral status framing instead.',
      '- Do NOT include placeholders like [current stage], [next milestone], or [specific next action]. If exact details are not provided, commit to sending the status update instead.',
    ]
  }

  return [
    '- If the frustration is vague, ask for one specific point of feedback or propose a focused correction step.',
  ]
}

function endProjectInstructionLines(clientMessage?: string): string[] {
  const signals = analyzeEndProjectSignals(clientMessage)

  if (signals.conflictClose) {
    return [
      '- The client is pushing extra work/payment-after terms or rejecting scope/milestone discussion.',
      '- Do NOT write a generic project wrap-up.',
      '- State that work cannot continue under those terms, then close the project at this stage.',
      '- You may mention "scope and payment terms" only as the rejected terms. Do NOT discuss invoices, balances, payment collection, or "once payment clears" conditions.',
      '- State the handoff step as completed work to date plus a handoff summary.',
    ]
  }

  return [
    '- Use normal project closure: acknowledge closure, confirm the project is closing, and state the handoff step.',
  ]
}

export function buildRewritePrompt(
  text: string,
  tone: ToneVariant,
  issues: ValidationIssue[],
  ctx?: GenerationContext,
): string {
  const cadenceExpectations = ctx?.goal === 'set_expectations_clearly'
  const expectationInstructions = cadenceExpectations ? expectationInstructionLines(ctx?.clientMessage).join('\n') : ''
  const deescalationInstructions = ctx?.goal === 'deescalate_tension' ? deescalationInstructionLines(ctx?.clientMessage).join('\n') : ''
  const endProjectInstructions = ctx?.goal === 'end_project' ? endProjectInstructionLines(ctx?.clientMessage).join('\n') : ''
  const issueList = issues
    .map(i => {
      if (cadenceExpectations && i === 'NO_BOUNDARY') {
        return '- State the communication boundary: updates happen at clear review points, not after every individual change.'
      }
      if (cadenceExpectations && i === 'NO_NEXT_STEP') {
        return '- Add the next communication step you initiate, such as sending the next update once this round is ready for review.'
      }
      if (cadenceExpectations && i === 'JUSTIFICATION_LEAK') {
        return '- Remove unsupported process, schedule, feedback-incorporation, or revision-round claims. Do not say work is on schedule, mention planned check-ins, use "Noted on the check-in", say feedback gets incorporated, mention included revision rounds, or offer to scope out a collaboration structure.'
      }
      if (i === 'LECTURING') return `- ${LECTURING_ADVICE_BY_TONE[tone]}`
      return `- ${ISSUE_MAP[i]}`
    })
    .join('\n')
  return `You are rewriting a client reply to meet strict quality rules.

Tone: ${tone} — keep strictly to this tone. Do not soften or intensify beyond it.

Fix these specific issues:
${issueList}
${expectationInstructions ? `\nClient-specific expectation guidance:\n${expectationInstructions}` : ''}
${deescalationInstructions ? `\nClient-specific de-escalation guidance:\n${deescalationInstructions}` : ''}
${endProjectInstructions ? `\nClient-specific project-closure guidance:\n${endProjectInstructions}` : ''}

Do NOT:
- add new information
- change the intent
- introduce generic phrases
- apologize or seek permission
- use bracketed or template placeholders like [current stage], [next milestone], or [specific next action]
- say work is on schedule, mention planned check-ins, use "Noted on the check-in", say feedback gets incorporated, mention included revision rounds, or offer to scope out a collaboration structure

Keep it concise (2–4 sentences max). Plain text only. No JSON.

Rewrite this message:

${text}`
}

// ─── Pipeline: Strict Regeneration Prompt ────────────────────────────────────

export function buildStrictVariantPrompt(ctx: GenerationContext): string {
  const { tone, goal, clientMessage } = ctx

  // ── Goal-specific structure ─────────────────────────────────────────────────
  // Some goals require non-standard structure that must NOT be flattened by the strict prompt.
  if (goal === 'ask_for_clarification') {
    return `Write a single ${tone} reply asking for specific clarification, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. Do NOT enforce a boundary or mention scope/budget
2. Ask one specific question that identifies what needs to change
3. For vague subjective feedback, ask a choice-based question with 2–4 generic dimensions (for example: layout, typography, color palette, or overall visual density)
4. Do NOT invent project-specific details when context is missing
5. Do NOT offer a quote, proposal, or next step until the answer is received

FORBIDDEN:
- sorry, apologies, no worries
- let me know if, would you like, does that work
- maybe, just, perhaps, kind of
- legal/contract phrasing

Plain text only. No JSON. 1–2 sentences.`
  }

  if (goal === 'deescalate_tension') {
    const deescalationInstructions = deescalationInstructionLines(clientMessage).join('\n')
    const deescalationSignals = analyzeDeescalationSignals(clientMessage)

    if (deescalationSignals.commercialRisk) {
      return `Write a single ${tone} reply for mixed-risk de-escalation, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. Open with a brief controlled acknowledgment (for Diplomatic, prefer "Understood — I want to keep this clear and constructive.")
2. State that the conversation/work cannot continue under those terms
3. Offer a controlled status/reset step: what is complete, what remains, and the next controlled step
4. Do NOT offer a quote, pricing, proposal, estimate, or paid path
5. Do NOT turn this into a full payment collection reply
6. Do NOT defend the work or sound corrective

CLIENT-SPECIFIC GUIDANCE:
${deescalationInstructions}

FORBIDDEN:
- sorry, apologies, happy to, no worries
- standalone generic openers: "I understand.", "I see.", "makes sense"
- quote, pricing, proposal, estimate, budget
- payment collection language, invoice chasing, balance collection, once payment clears
- asking for permission or inviting negotiation
- legal phrasing

Plain text only. No JSON. 2–3 sentences.`
    }

    return `Write a single ${tone} reply that de-escalates tension, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. First sentence must acknowledge the client's frustration directly (e.g., "I hear the frustration", "That's not the experience I want either")
2. Second sentence must follow the client-specific de-escalation guidance below
3. Do NOT mention scope, budget, quote, or terms anywhere
4. Do NOT defend the work or sound corrective

CLIENT-SPECIFIC GUIDANCE:
${deescalationInstructions}

FORBIDDEN:
- standalone generic openers: "I understand.", "I see.", "makes sense"
- scope, budget, quote, terms, contract
- asking for more specifics when the client already identified slow progress or timeline frustration
- placeholders like [current stage], [next milestone], [specific next action], or [next checkpoint]
- legal phrasing

Plain text only. No JSON. 2 sentences.`
  }

  if (goal === 'decline_politely') {
    return `Write a single ${tone} reply declining the request, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. Clearly refuse the request
2. Use a natural, human tone: brief, respectful, and complete without sounding legal or robotic
3. Confirm what continues (current scope or project) — provide closure, not a path forward
4. Do NOT offer a quote, proposal, future paid work, or "if that changes" language
5. Do NOT turn this into a payment-first reply, even if the client mentions paying after extra work
6. Do NOT open a follow-up path

FORBIDDEN:
- sorry, apologies, happy to, no worries
- quote, proposal, scope, send pricing
- payment, paid, invoice, balance, payment clears, once payment
- "if that changes", "once budget", "I'll scope it"
- legal/contract phrasing

Plain text only. No JSON. 2 sentences.`
  }

  if (goal === 'end_project') {
    const endProjectInstructions = endProjectInstructionLines(clientMessage).join('\n')

    return `Write a single ${tone} reply closing the project, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. Acknowledge the decision (brief, neutral, final)
2. Confirm closure
3. State the handoff step (summary, finalization)
4. Follow the client-specific project-closure guidance below
5. Do NOT justify or defend the work

CLIENT-SPECIFIC PROJECT-CLOSURE GUIDANCE:
${endProjectInstructions}

FORBIDDEN:
- sorry, apologies, no worries
- revision, balance, outstanding, release
- invoices, payment collection, once payment clears, after payment, when payment
- "if that changes", future-path language
- legal/contract phrasing

Plain text only. No JSON. 2–3 sentences.`
  }

  // ── Standard scope/payment/timeline goals — apply tone-specific structure ──
  if (goal === 'set_expectations_clearly') {
    const expectationInstructions = expectationInstructionLines(clientMessage).join('\n')
    const expectationIssueGuidance = ctx.primaryIssue
      ? `Detected primary issue: ${ctx.primaryIssue}. Keep the selected goal as expectations: address this only as communication/workflow expectations, not as a scope/payment enforcement reply.`
      : 'No commercial boundary issue is required; keep this as communication/workflow expectations.'

    if (tone === 'diplomatic') {
      return `Write a single Diplomatic reply setting communication expectations, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. Open with a brief, neutral acknowledgment (prefer "Thanks for checking in."). MANDATORY first sentence.
2. Address the client's specific expectation asks directly and briefly
3. Set a realistic communication boundary without flattening the reply into a generic template
4. Do NOT mention scope, budget, quote, pricing, proposal, or payment
5. Do NOT say work is on schedule, mention planned check-ins, use "Noted on the check-in", say feedback gets incorporated, mention included revision rounds, or offer to scope out a collaboration structure

CLIENT-SPECIFIC GUIDANCE:
${expectationInstructions}

ISSUE GUIDANCE:
${expectationIssueGuidance}

FORBIDDEN:
- sorry, apologies, happy to, no worries
- standalone generic openers: "I understand.", "I see.", "makes sense"
- let me know if, would you like, does that work
- maybe, just, perhaps, kind of
- scope, budget, quote, pricing, proposal, payment
- work is progressing on schedule, next planned check-in, Noted on the check-in, feedback gets incorporated, included revision rounds, scope out a collaboration structure
- legal/contract phrasing

Plain text only. No JSON. 2–3 sentences.`
    }

    if (tone === 'firm') {
      return `Write a single Firm reply setting communication expectations, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. Open directly with the communication boundary — NO acknowledgment, NO warm opener
2. Address the client's specific expectation asks directly and briefly
3. Set a realistic communication boundary without flattening the reply into a generic template
4. Do NOT mention scope, budget, quote, pricing, proposal, or payment
5. Do NOT say work is on schedule, mention planned check-ins, use "Noted on the check-in", say feedback gets incorporated, mention included revision rounds, or offer to scope out a collaboration structure

CLIENT-SPECIFIC GUIDANCE:
${expectationInstructions}

ISSUE GUIDANCE:
${expectationIssueGuidance}

FORBIDDEN:
- sorry, apologies, happy to, no worries
- acknowledgment openers ("Got it", "Noted", "Thanks for")
- let me know if, would you like, does that work
- maybe, just, perhaps, kind of
- standalone generic openers: "I understand.", "I see.", "makes sense"
- scope, budget, quote, pricing, proposal, payment
- work is progressing on schedule, next planned check-in, Noted on the check-in, feedback gets incorporated, included revision rounds, scope out a collaboration structure
- legal/contract phrasing

Plain text only. No JSON. 2–3 sentences.`
    }

    return `Write a single Boundary-setting reply setting communication expectations, in response to: "${clientMessage}"

STRICT REQUIREMENTS:
1. Open with the communication boundary as a final decision — NO acknowledgment, NO warm opener, NO softening
2. Address the client's specific expectation asks directly and briefly
3. Set a realistic communication boundary without flattening the reply into a generic template
4. Do NOT mention scope, budget, quote, pricing, proposal, or payment
5. Do NOT say work is on schedule, mention planned check-ins, use "Noted on the check-in", say feedback gets incorporated, mention included revision rounds, or offer to scope out a collaboration structure

CLIENT-SPECIFIC GUIDANCE:
${expectationInstructions}

ISSUE GUIDANCE:
${expectationIssueGuidance}

FORBIDDEN:
- sorry, apologies, happy to, no worries
- acknowledgment openers, warm openers
- let me know if, would you like, does that work
- maybe, just, perhaps, kind of
- scope, budget, quote, pricing, proposal, payment
- work is progressing on schedule, next planned check-in, Noted on the check-in, feedback gets incorporated, included revision rounds, scope out a collaboration structure
- legal/contract phrasing

Plain text only. No JSON. 2 sentences.`
  }

  if (tone === 'diplomatic') {
    return `Write a single Diplomatic reply for a freelancer responding to: "${clientMessage}"

Goal: ${goal}

STRICT REQUIREMENTS:
1. Open with a brief, neutral acknowledgment — MANDATORY first sentence. Select using this priority order:
   - Client explicitly praises work → "Glad the [work] is landing well."
   - Frustration + scope/payment pressure → "Understood —" (risk takes priority over emotion)
   - Pure frustration/impatience/disappointment → "I understand why that feels frustrating."
   - Mild concern or reported issue (not entitled) → "I understand the concern." or "Appreciate you flagging this —"
   - Vague/subjective feedback → "That gives me a general direction —"
   - Direct/demanding/scope push/payment pressure → "Understood —"
   - Client sent a list → "Got the list —" or "Got it —"
   - Organized non-hostile message → "Thanks for laying this out." or "Thanks for sending these over."
   - Default → "Got it —" or "I see what you're asking for —"
2. Do NOT use "Noted on..." openers — stiff and impersonal.
3. The opener must match the client message, not just the goal. Never imply acceptance of extra work, agreement with a demand, or invented praise.
4. State the boundary clearly (request is outside scope or not covered under current budget).
5. End with a concrete next step you initiate (e.g., send quote, prepare proposal, share timing).
6. Optionally reassure that current work continues.

FORBIDDEN:
- sorry, apologies, happy to, no worries
- "makes sense", "solid additions", "great idea"
- let me know if, would you like, does that work
- maybe, just, perhaps, kind of
- legal/contract phrasing
- correcting the client's framing about effort, complexity, or duration
- redundant scope phrasing, such as saying both "outside the brief" and "not covered under the current scope"
- speculative justification clauses after the boundary (e.g., "these each require their own scope and timeline"). The "Current work continues" closer is allowed.
- warm or grateful openers for aggressive or entitled clients

Plain text only. No JSON. 3–4 sentences.`
  }

  if (tone === 'firm') {
    return `Write a single Firm reply for a freelancer responding to: "${clientMessage}"

Goal: ${goal}

STRICT REQUIREMENTS:
1. Open with the boundary directly — NO acknowledgment, NO warm opener
2. State what is not included — directly, no softening
3. End with a concrete next step you initiate

FORBIDDEN:
- sorry, apologies, happy to, no worries
- acknowledgment openers ("Got it", "Noted", "Thanks for")
- let me know if, would you like, does that work
- maybe, just, perhaps, kind of
- standalone generic openers: "I understand.", "I see.", "makes sense"
- legal/contract phrasing
- correcting the client's framing about effort, complexity, or duration
- counting the client's requests ("those four items", "these three changes"). Use collective phrasing ("these changes", "the requested updates") instead.

Plain text only. No JSON. 2–3 sentences.`
  }

  // boundary-setting
  return `Write a single Boundary-setting reply for a freelancer responding to: "${clientMessage}"

Goal: ${goal}

STRICT REQUIREMENTS:
1. Open with the boundary as a final decision — NO acknowledgment, NO warm opener, NO softening
2. Use terminal boundary wording, not just neutral scope description. Prefer decisive phrasing such as "won't be folded into the current scope", "won't be added to the current round", or "isn't moving forward as part of this scope".
3. State the consequence or path forward (separate quote, current work continues) — clipped, not explained
4. The reply must feel TERMINAL — no negotiation tone, no invitation to discuss

This must read as a different REGISTER from Firm — not just shorter, but more decisive and less explanatory.

FORBIDDEN:
- sorry, apologies, happy to, no worries
- acknowledgment openers, warm openers
- maybe, just, perhaps, kind of
- standalone generic openers: "I understand.", "I see."
- explanations of why the client's reasoning is wrong
- counting/listing the client's items (e.g., "those four updates")
- legal/contract phrasing

Plain text only. No JSON. 1–3 sentences.`
}
