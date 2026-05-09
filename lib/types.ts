// ─── Input Types ──────────────────────────────────────────────────────────────

export type Profession = 'designer' | 'copywriter' | 'marketer' | 'developer' | 'consultant' | 'agency' | 'other'
export type Tone = 'diplomatic' | 'balanced' | 'firm' | 'assertive'
export type Length = 'short' | 'medium' | 'long'
export type GoalId =
  | 'enforce_scope_boundary'
  | 'request_payment_before_continuing'
  | 'decline_politely'
  | 'offer_paid_extension'
  | 'set_expectations_clearly'
  | 'deescalate_tension'
  | 'end_project'
  | 'ask_for_clarification'

export type ToneVariant = 'diplomatic' | 'firm' | 'boundary-setting'

export interface FactToggles {
  outside_scope: boolean
  revisions_used: boolean
  payment_overdue: boolean
  timeline_affected: boolean
  keep_relationship: boolean
  repeat_offender: boolean
}

export interface GenerateFormData {
  client_message: string
  goal: GoalId
  tone: Tone
  length: Length
  profession: Profession
  fact_toggles: FactToggles
  custom_detail?: string
  must_include?: string[]
  must_avoid?: string[]
}

export interface RegenerateFormData {
  variant_id: string
  generation_id: string
  original_response_text: string
  original_strategy_summary: string
  instruction: string
  // original context for building prompt
  goal: GoalId
  tone: Tone
  profession: Profession
}

// ─── Claude Payload Types ─────────────────────────────────────────────────────

export interface ProfessionProfile {
  primary_gig: string
  secondary_gig?: string
  tertiary_gig?: string
}

export interface BusinessRules {
  revision_policy?: string
  scope_policy?: string
  payment_policy?: string
  relationship_priority?: string
}

export interface ClaudeInputPayload {
  client_message: string
  goal: string
  tone: string
  length: string
  profession_profile: ProfessionProfile
  business_rules: BusinessRules
  fact_toggles: FactToggles
  must_include: string[]
  must_avoid: string[]
  custom_detail: string
  user_style_memory: Record<string, unknown>
}

// ─── Claude Output Types ──────────────────────────────────────────────────────

export interface ScenarioClassification {
  primary_issue: string
  secondary_issue: string | null
  emotional_heat: 'low' | 'medium' | 'high'
  legal_risk: 'low' | 'medium' | 'high'
  context_confidence: 'low' | 'medium' | 'high'
}

export interface ComplianceFlags {
  invented_facts_detected: boolean
  legal_escalation_present: boolean
  pricing_or_numbers_added: boolean
  timeline_added: boolean
  contract_claim_added: boolean
}

export interface VariantResult {
  id?: string
  tone_variant: ToneVariant
  response_text: string
  strategy_summary: string
  stance_summary?: string
  compliance_flags: ComplianceFlags
}

export interface GlobalNotes {
  missing_context_warning: string | null
  recommended_followup_input: string | null
}

export interface ClaudeOutputPayload {
  scenario_classification: ScenarioClassification
  variants: VariantResult[]
  global_notes: GlobalNotes
}

// ─── API Response Types ───────────────────────────────────────────────────────

export type ApiStatus = 'SUCCESS' | 'FALLBACK' | 'CLIENT_ERROR' | 'VALIDATION_FAILED' | 'NETWORK_ERROR' | 'AUTH_ERROR' | 'CREDIT_ERROR'

export interface GenerateSuccessResponse {
  status: 'SUCCESS' | 'FALLBACK'
  data: ClaudeOutputPayload
  generationId: string
}

export interface ApiErrorResponse {
  status: Exclude<ApiStatus, 'SUCCESS' | 'FALLBACK'>
  reason?: string
  message?: string
}

export type GenerateApiResponse = GenerateSuccessResponse | ApiErrorResponse

export interface RegenerateSuccessResponse {
  status: 'SUCCESS'
  data: Pick<VariantResult, 'response_text' | 'strategy_summary' | 'compliance_flags'>
  drift_warning?: boolean
}

export type RegenerateApiResponse = RegenerateSuccessResponse | ApiErrorResponse

export interface FollowupFormData {
  parent_generation_id: string
  selected_tone_variant: ToneVariant
  client_followup_message: string
  goal: GoalId
  profession: Profession
  fact_toggles: FactToggles
  custom_detail?: string
  must_include?: string[]
  must_avoid?: string[]
}

export interface FollowupSuccessResponse {
  status: 'SUCCESS' | 'FALLBACK'
  data: {
    response_text: string
    strategy_summary: string
    stance_summary: string | null
    compliance_flags: ComplianceFlags
    scenario_classification: ScenarioClassification
  }
  generationId: string
}

export type FollowupApiResponse = FollowupSuccessResponse | ApiErrorResponse

// ─── Database Row Types ───────────────────────────────────────────────────────

export interface UserProfile {
  id: string
  first_name?: string
  last_name?: string
  primary_gig: Profession
  secondary_gig?: Profession
  tertiary_gig?: Profession
  preferred_tone: Tone
  preferred_length: Length
  style_rules?: string[]
  adaptive_behavior?: AdaptiveBehavior
  micro_style_profile?: MicroStyleProfile
  micro_style_updated_at?: string
  created_at: string
  updated_at: string
}

export interface UserPolicy {
  id: string
  revision_policy?: string
  scope_policy?: string
  payment_policy?: string
  relationship_priority?: string
  updated_at: string
}

export interface Generation {
  id: string
  user_id: string
  client_message: string
  goal: GoalId
  tone: Tone
  length: Length
  profession: Profession
  fact_toggles: FactToggles
  custom_detail?: string
  scenario_classification?: ScenarioClassification
  global_notes?: GlobalNotes
  credits_used: number
  created_at: string
  parent_generation_id?: string
  parent_tone_variant?: ToneVariant
  stance_summary?: string
}

export interface GenerationVariant {
  id: string
  generation_id: string
  tone_variant: ToneVariant
  response_text: string
  strategy_summary?: string
  compliance_flags?: ComplianceFlags
  selected: boolean
  copied: boolean
  created_at: string
}

export interface RegenerationRequest {
  id: string
  variant_id: string
  user_id: string
  instruction: string
  result_text: string
  credits_used: number
  created_at: string
}

export interface GenerationVariantWithRegen extends GenerationVariant {
  regeneration_requests: RegenerationRequest[]
}

export interface GenerationWithVariants extends Generation {
  generation_variants: GenerationVariant[]
}

export interface GenerationWithRegen extends Generation {
  generation_variants: GenerationVariantWithRegen[]
}

export interface CreditInfo {
  credits: number
  plan: 'free' | 'starter' | 'pro' | 'anonymous'
  payment_past_due?: boolean
  stripe_subscription_status?: string | null
}

export interface UserStyleMemory {
  preferred_tone?: string
  style_rules?: string[]
  phrases_to_avoid?: string[]
}

export interface MicroStyleProfile {
  prefers_compact_sentences: boolean
  prefers_direct_openers: boolean
  prefers_single_paragraph: boolean
  prefers_explicit_next_step: boolean
  boundary_style: 'matter_of_fact' | 'relationship_preserving'
}

export interface AdaptiveBehavior {
  preferred_variant?: 'diplomatic' | 'firm' | 'boundary-setting' | null
  prefers_short?: boolean
  prefers_direct?: boolean
  prefers_strong_boundary?: boolean
  avoids_soft_tone?: boolean
  micro_style?: MicroStyleProfile
}

// ─── Generation Quality Pipeline Types ───────────────────────────────────────

export type IssueType = 'payment' | 'scope' | 'timeline' | 'revision' | 'other'

export type ValidationIssue =
  | 'BANNED_PHRASE'
  | 'PERMISSION_SEEKING'
  | 'NO_BOUNDARY'
  | 'NO_NEXT_STEP'
  | 'TOO_LONG'
  | 'REPETITION'
  | 'LEGAL_TONE'
  | 'SOFT_LANGUAGE'
  | 'GENERIC'
  | 'FRAGMENTATION'
  | 'EMPTY_OUTPUT'
  | 'ISSUE_MISALIGNMENT'
  | 'NO_CLARIFICATION'
  | 'UPSELL_LEAK'
  | 'NO_ACKNOWLEDGMENT'
  | 'ESCALATION_LEAK'
  | 'JUSTIFICATION_LEAK'
  | 'LECTURING'
  | 'NO_DIPLOMATIC_ACK'
  | 'BOUNDARY_LISTING'
  | 'PLACEHOLDER_TEXT'
  | 'GOAL_CONFLICT'

export type TextValidationResult = {
  pass: boolean        // score >= 80
  issues: ValidationIssue[]
  score: number        // 0–100
}

export type GenerationContext = {
  tone: ToneVariant
  clientMessage: string
  goal: string
  primaryIssue?: string
}

export type PipelineStage = 'initial' | 'rewrite' | 'regenerate' | 'fallback'

export type PipelineResult = {
  text: string
  tone: ToneVariant    // carried for final validation pass
  stage: PipelineStage
  issues: ValidationIssue[]
  score: number
}

export type PipelineBudget = { remaining: number }
