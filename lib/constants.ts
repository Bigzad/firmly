import type { GoalId, Tone, Length, Profession } from './types'

export const GOALS: { id: GoalId; label: string; description: string }[] = [
  { id: 'enforce_scope_boundary', label: 'Enforce scope boundary', description: 'Push back on out-of-scope requests' },
  { id: 'request_payment_before_continuing', label: 'Request payment first', description: 'Hold work until invoice is settled' },
  { id: 'decline_politely', label: 'Decline politely', description: 'Say no without burning the bridge' },
  { id: 'offer_paid_extension', label: 'Offer paid extension', description: 'Propose extra work at additional cost' },
  { id: 'set_expectations_clearly', label: 'Set expectations', description: 'Clarify what is and isn\'t included' },
  { id: 'deescalate_tension', label: 'De-escalate tension', description: 'Cool down a heated exchange' },
  { id: 'end_project', label: 'End the project', description: 'Close out the engagement professionally' },
  { id: 'ask_for_clarification', label: 'Ask for clarification', description: 'Request clearer requirements before proceeding' },
]

export const TONES: { id: Tone; label: string }[] = [
  { id: 'diplomatic', label: 'Diplomatic' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'firm', label: 'Firm' },
  { id: 'assertive', label: 'Assertive' },
]

export const LENGTHS: { id: Length; label: string; description: string }[] = [
  { id: 'short', label: 'Short', description: '1–2 sentences' },
  { id: 'medium', label: 'Medium', description: '2–4 sentences' },
  { id: 'long', label: 'Long', description: '4–6 sentences' },
]

export const PROFESSIONS: { id: Profession; label: string }[] = [
  { id: 'designer', label: 'Designer' },
  { id: 'copywriter', label: 'Copywriter' },
  { id: 'marketer', label: 'Marketer' },
  { id: 'developer', label: 'Developer' },
  { id: 'consultant', label: 'Consultant' },
  { id: 'agency', label: 'Agency' },
  { id: 'other', label: 'Other' },
]

export const FACT_TOGGLES: { id: keyof import('./types').FactToggles; label: string }[] = [
  { id: 'outside_scope', label: 'Outside scope' },
  { id: 'revisions_used', label: 'Revisions used up' },
  { id: 'payment_overdue', label: 'Payment overdue' },
  { id: 'timeline_affected', label: 'Timeline affected' },
  { id: 'keep_relationship', label: 'Keep the relationship' },
  { id: 'repeat_offender', label: 'Repeat offender' },
]

export const REFINE_CHIPS_BASIC: { id: string; label: string; instruction: string }[] = [
  { id: 'shorter', label: 'Make shorter', instruction: 'Make the reply significantly shorter while keeping the core message.' },
  { id: 'more_direct', label: 'More direct', instruction: 'Make the reply more direct and cut any softening language.' },
  { id: 'remove_apology', label: 'Remove apology', instruction: 'Remove any apologetic language or over-explanation.' },
]

export const REFINE_CHIPS_PRO: { id: string; label: string; instruction: string }[] = [
  {
    id: 'stronger_boundary',
    label: 'Stronger boundary',
    instruction: 'Rewrite with: (1) no softening language such as "I hope", "perhaps", or "if possible", (2) shorter declarative sentences, (3) the boundary stated as final and not open to negotiation, (4) same facts and intent preserved exactly.',
  },
  {
    id: 'remove_emotion',
    label: 'Remove emotion',
    instruction: 'Rewrite with: (1) no empathy lines or emotional mirroring, (2) no validation phrases such as "I understand how you feel" or "I can see why", (3) purely factual and professional language only, (4) same boundary and next step preserved.',
  },
  {
    id: 'payment_pressure',
    label: 'Add payment pressure',
    instruction: 'Rewrite with: (1) payment mentioned in the first or second sentence, (2) work resumption explicitly tied to payment clearance, (3) no aggressive language, (4) all other facts and intent preserved.',
  },
  {
    id: 'unarguable',
    label: 'Make it unarguable',
    instruction: 'Rewrite with: (1) no hedging words such as "might", "could", "perhaps", or "maybe", (2) no optional phrasing, (3) every sentence stated as fact not possibility, (4) same facts preserved, no new information added.',
  },
  {
    id: 'soften_keep',
    label: 'Soften, keep boundary',
    instruction: 'Rewrite with: (1) a polite and warm opener acknowledging the client, (2) the boundary kept completely intact and unchanged, (3) a constructive next step offered, (4) no concessions or weakening of the stated position.',
  },
]

export const REFINE_CHIPS = [...REFINE_CHIPS_BASIC, ...REFINE_CHIPS_PRO]

export const ISSUE_CONTEXTS = [
  'Scope creep',
  'Late payment',
  'Revision dispute',
  'Project cancellation',
  'Unclear brief',
]

export const RELATIONSHIP_PRIORITIES = [
  { id: 'long-term', label: 'Long-term relationship' },
  { id: 'transactional', label: 'Transactional' },
  { id: 'one-time', label: 'One-time project' },
]

export const VOICE_STYLE_OPTIONS: { id: string; label: string; rule: string }[] = [
  { id: 'always_direct', label: 'Always be direct', rule: 'always_direct' },
  { id: 'avoid_apologizing', label: 'Avoid apologizing', rule: 'avoid_apologizing' },
  { id: 'keep_replies_short', label: 'Keep replies short', rule: 'keep_replies_short' },
  { id: 'polite_but_firm', label: 'Be polite but firm', rule: 'polite_but_firm' },
  { id: 'avoid_emotional_language', label: 'Avoid emotional language', rule: 'avoid_emotional_language' },
]

export const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    credits: 5,
    interval: null,
    features: [
      '5 credits (one-time)',
      '3 reply variants per generation',
      'Smart goal detection',
      'Copy & basic refine',
      'Generation history',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    price: 19.99,
    credits: 40,
    interval: 'month',
    features: [
      '40 credits / month',
      'Everything in Free',
      'Your Voice (style lock)',
      'Policy memory',
      'Settings customization',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 29.99,
    credits: 150,
    interval: 'month',
    features: [
      '150 credits / month',
      'Everything in Starter',
      'Smart Adaptation (learns your style)',
      'Advanced refinements',
      'Full Voice control',
    ],
  },
]

export const MAX_CLIENT_MESSAGE_CHARS = 3000
export const MAX_CUSTOM_DETAIL_CHARS = 500
export const MAX_TAGS = 10
export const MAX_TAG_CHARS = 50
export const ANONYMOUS_GENERATION_LIMIT = 2
export const ANONYMOUS_STORAGE_KEY = 'firmly_anon_count'
export const DRIFT_THRESHOLD = 0.3
