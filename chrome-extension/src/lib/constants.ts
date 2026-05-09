export const GOALS = [
  { id: 'enforce_scope_boundary', label: 'Enforce scope boundary' },
  { id: 'request_payment_before_continuing', label: 'Request payment' },
  { id: 'decline_politely', label: 'Decline politely' },
  { id: 'offer_paid_extension', label: 'Offer paid extension' },
  { id: 'set_expectations_clearly', label: 'Set expectations' },
  { id: 'deescalate_tension', label: 'De-escalate tension' },
  { id: 'end_project', label: 'End the project' },
  { id: 'ask_for_clarification', label: 'Ask for clarification' },
] as const

export type GoalId = typeof GOALS[number]['id']

export const TONES = [
  { id: 'diplomatic', label: 'Diplomatic', short: 'D' },
  { id: 'balanced', label: 'Balanced', short: 'B' },
  { id: 'firm', label: 'Firm', short: 'F' },
  { id: 'assertive', label: 'Assertive', short: 'A' },
] as const

export type ToneId = typeof TONES[number]['id']

export const DEFAULT_FACT_TOGGLES = {
  outside_scope: false,
  revisions_used: false,
  payment_overdue: false,
  timeline_affected: false,
  keep_relationship: false,
  repeat_offender: false,
}
