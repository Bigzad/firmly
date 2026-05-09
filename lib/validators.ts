import type {
  ClaudeOutputPayload,
  VariantResult,
  ComplianceFlags,
  ScenarioClassification,
  ToneVariant,
  FactToggles,
} from './types'

const VALID_TONE_VARIANTS: ToneVariant[] = ['diplomatic', 'firm', 'boundary-setting']
const VALID_HEAT_VALUES = ['low', 'medium', 'high'] as const

function coerceBoolean(val: unknown): boolean {
  if (typeof val === 'boolean') return val
  if (val === 'true' || val === '1') return true
  if (val === 'false' || val === '0' || val === null || val === undefined) return false
  return Boolean(val)
}

function validateComplianceFlags(raw: unknown): ComplianceFlags {
  if (!raw || typeof raw !== 'object') {
    return {
      invented_facts_detected: false,
      legal_escalation_present: false,
      pricing_or_numbers_added: false,
      timeline_added: false,
      contract_claim_added: false,
    }
  }
  const r = raw as Record<string, unknown>
  return {
    invented_facts_detected: coerceBoolean(r.invented_facts_detected),
    legal_escalation_present: coerceBoolean(r.legal_escalation_present),
    pricing_or_numbers_added: coerceBoolean(r.pricing_or_numbers_added),
    timeline_added: coerceBoolean(r.timeline_added),
    contract_claim_added: coerceBoolean(r.contract_claim_added),
  }
}

function validateScenarioClassification(raw: unknown): ScenarioClassification {
  if (!raw || typeof raw !== 'object') {
    return {
      primary_issue: 'unknown',
      secondary_issue: null,
      emotional_heat: 'medium',
      legal_risk: 'low',
      context_confidence: 'medium',
    }
  }
  const r = raw as Record<string, unknown>
  return {
    primary_issue: typeof r.primary_issue === 'string' ? r.primary_issue : 'unknown',
    secondary_issue: typeof r.secondary_issue === 'string' ? r.secondary_issue : null,
    emotional_heat: VALID_HEAT_VALUES.includes(r.emotional_heat as never) ? (r.emotional_heat as 'low' | 'medium' | 'high') : 'medium',
    legal_risk: VALID_HEAT_VALUES.includes(r.legal_risk as never) ? (r.legal_risk as 'low' | 'medium' | 'high') : 'low',
    context_confidence: VALID_HEAT_VALUES.includes(r.context_confidence as never) ? (r.context_confidence as 'low' | 'medium' | 'high') : 'medium',
  }
}

export interface ValidationResult {
  valid: boolean
  data?: ClaudeOutputPayload
  errors: string[]
}

export function validateGenerateResponse(parsed: unknown): ValidationResult {
  const errors: string[] = []

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, errors: ['Response is not an object'] }
  }

  const raw = parsed as Record<string, unknown>

  // Validate variants array
  if (!Array.isArray(raw.variants)) {
    return { valid: false, errors: ['Missing variants array'] }
  }

  if (raw.variants.length !== 3) {
    errors.push(`Expected exactly 3 variants, got ${raw.variants.length}`)
    // Don't return immediately — try to extract what we can
  }

  const variants: VariantResult[] = []

  for (const [i, v] of (raw.variants as unknown[]).entries()) {
    if (!v || typeof v !== 'object') {
      errors.push(`Variant ${i} is not an object`)
      continue
    }
    const rv = v as Record<string, unknown>

    if (!VALID_TONE_VARIANTS.includes(rv.tone_variant as ToneVariant)) {
      errors.push(`Variant ${i} has invalid tone_variant: ${rv.tone_variant}`)
    }
    if (typeof rv.response_text !== 'string' || !rv.response_text.trim()) {
      errors.push(`Variant ${i} has empty response_text`)
      continue
    }

    variants.push({
      tone_variant: (VALID_TONE_VARIANTS.includes(rv.tone_variant as ToneVariant) ? rv.tone_variant : 'diplomatic') as ToneVariant,
      response_text: rv.response_text as string,
      strategy_summary: typeof rv.strategy_summary === 'string' ? rv.strategy_summary : '',
      compliance_flags: validateComplianceFlags(rv.compliance_flags),
    })
  }

  if (variants.length === 0) {
    return { valid: false, errors: [...errors, 'No valid variants could be extracted'] }
  }

  // Sort to canonical order
  const order: ToneVariant[] = ['diplomatic', 'firm', 'boundary-setting']
  variants.sort((a, b) => order.indexOf(a.tone_variant) - order.indexOf(b.tone_variant))

  const data: ClaudeOutputPayload = {
    scenario_classification: validateScenarioClassification(raw.scenario_classification),
    variants,
    global_notes: {
      missing_context_warning: typeof (raw.global_notes as Record<string, unknown>)?.missing_context_warning === 'string'
        ? (raw.global_notes as Record<string, unknown>).missing_context_warning as string
        : null,
      recommended_followup_input: typeof (raw.global_notes as Record<string, unknown>)?.recommended_followup_input === 'string'
        ? (raw.global_notes as Record<string, unknown>).recommended_followup_input as string
        : null,
    },
  }

  // Hard fail only if core structure is broken
  if (errors.length > 0 && variants.length < 3) {
    return { valid: false, errors, data }
  }

  return { valid: true, data, errors }
}

export interface RegenerateValidationResult {
  valid: boolean
  data?: Pick<VariantResult, 'response_text' | 'strategy_summary' | 'compliance_flags'>
  errors: string[]
}

export function validateRegenerateResponse(parsed: unknown): RegenerateValidationResult {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, errors: ['Response is not an object'] }
  }

  const raw = parsed as Record<string, unknown>

  // Claude may return a single variant object or wrap it
  const variant = (raw.variant ?? raw) as Record<string, unknown>

  if (typeof variant.response_text !== 'string' || !variant.response_text.trim()) {
    return { valid: false, errors: ['Missing response_text in regenerate response'] }
  }

  return {
    valid: true,
    data: {
      response_text: variant.response_text as string,
      strategy_summary: typeof variant.strategy_summary === 'string' ? variant.strategy_summary : '',
      compliance_flags: validateComplianceFlags(variant.compliance_flags),
    },
    errors: [],
  }
}

export interface FollowupValidationResult {
  valid: boolean
  data?: {
    tone_variant: ToneVariant
    response_text: string
    strategy_summary: string
    stance_summary: string
    compliance_flags: ComplianceFlags
    scenario_classification: ScenarioClassification
    global_notes: { missing_context_warning: string | null; recommended_followup_input: string | null }
  }
  errors: string[]
}

export function validateFollowupResponse(parsed: unknown): FollowupValidationResult {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, errors: ['Response is not an object'] }
  }

  const raw = parsed as Record<string, unknown>

  if (typeof raw.response_text !== 'string' || !raw.response_text.trim()) {
    return { valid: false, errors: ['Missing response_text in followup response'] }
  }

  return {
    valid: true,
    data: {
      tone_variant: VALID_TONE_VARIANTS.includes(raw.tone_variant as ToneVariant)
        ? (raw.tone_variant as ToneVariant)
        : 'firm',
      response_text: raw.response_text as string,
      strategy_summary: typeof raw.strategy_summary === 'string' ? raw.strategy_summary : '',
      stance_summary: typeof raw.stance_summary === 'string' ? raw.stance_summary : '',
      compliance_flags: validateComplianceFlags(raw.compliance_flags),
      scenario_classification: validateScenarioClassification(raw.scenario_classification),
      global_notes: {
        missing_context_warning: typeof (raw.global_notes as Record<string, unknown>)?.missing_context_warning === 'string'
          ? (raw.global_notes as Record<string, unknown>).missing_context_warning as string
          : null,
        recommended_followup_input: null,
      },
    },
    errors: [],
  }
}

// ─── Voice Rule Enforcement ───────────────────────────────────────────────────

interface VoiceRuleSpec {
  patterns: RegExp[]
  strip?: Array<{ match: RegExp; replacement: string }>
  violation: string
}

const VOICE_RULE_SPECS: Record<string, VoiceRuleSpec> = {
  avoid_apologizing: {
    patterns: [
      /\bsorry\b/i,
      /\bI apologize\b/i,
      /\bmy apologies\b/i,
      /\bI understand your frustration\b/i,
      /\bI'm afraid\b/i,
    ],
    strip: [
      // Replace whole apologetic opener sentences to avoid leaving fragments
      { match: /I('m| am) sorry (for|about|that)[^.!?]*[.!?]\s*/gi, replacement: '' },
      { match: /I('m| am) sorry[,.]?\s*/gi, replacement: '' },
      { match: /\bSorry (for|about|that)[^.!?]*[.!?]\s*/gi, replacement: '' },
      { match: /\bSorry[,.]?\s*/gi, replacement: '' },
      { match: /\bI apologize (for|that)[^.!?]*[.!?]\s*/gi, replacement: '' },
      { match: /\bI apologize[,.]?\s*/gi, replacement: '' },
      { match: /\bMy apologies[^.!?]*[.!?]\s*/gi, replacement: '' },
      // Replace with neutral alternative to preserve sentence flow
      { match: /\bI understand your frustration[,.]?\s*/gi, replacement: 'Noted. ' },
      { match: /\bI'm afraid\b/gi, replacement: 'Unfortunately' },
    ],
    violation: 'Contains apologetic language',
  },
  always_direct: {
    patterns: [
      /\bI just wanted to\b/i,
      /\bI was wondering\b/i,
      /\bperhaps you (could|might|can)\b/i,
      /\bif (you don't mind|it's okay|that works for you)\b/i,
      /\bwould it be possible\b/i,
    ],
    strip: [
      // Replace with direct equivalent — never blank
      { match: /\bI just wanted to\b/gi, replacement: 'I want to' },
      // Safe: consume "you [modal]" so the remainder is a direct imperative.
      // "I was wondering if you could confirm" → "Please confirm"
      { match: /\bI was wondering if you (could|can|would|will|might|should) /gi, replacement: 'Please ' },
      // Fallback: other forms of "I was wondering if" can't be safely replaced with "Please"
      // (e.g. "I was wondering if we could" → "Please we could" is broken).
      // Remove just the phrase and let cleanup capitalise what follows.
      { match: /\bI was wondering if\b\s*/gi, replacement: '' },
      { match: /\bI was wondering whether\b/gi, replacement: 'Please confirm whether' },
      { match: /\bperhaps you (could|might|can)\b/gi, replacement: 'please' },
      { match: /\b,?\s*if that works for you\b/gi, replacement: '' },
      { match: /\b,?\s*if it's okay\b/gi, replacement: '' },
      { match: /\bwould it be possible to\b/gi, replacement: 'please' },
      { match: /\bif you don't mind\b/gi, replacement: '' },
    ],
    violation: 'Contains indirect or weak phrasing',
  },
  avoid_emotional_language: {
    patterns: [
      /\bI understand how you feel\b/i,
      /\bI can (imagine|see why)\b/i,
      /\bI know this (is|can be) (frustrating|difficult|hard)\b/i,
      /\bI hear you\b/i,
      /\bI appreciate your (frustration|concern|patience)\b/i,
    ],
    strip: [
      // Remove entire emotional opener sentences when at start
      { match: /I understand how you feel[^.!?]*[.!?]\s*/gi, replacement: '' },
      { match: /I can (imagine|see why)[^.!?]*[.!?]\s*/gi, replacement: '' },
      { match: /I know this (is|can be) (frustrating|difficult|hard)[^.!?]*[.!?]\s*/gi, replacement: '' },
      // Replace mid-sentence occurrences to preserve flow
      { match: /\bI understand how you feel[,.]?\s*/gi, replacement: '' },
      { match: /\bI can imagine[,.]?\s*/gi, replacement: '' },
      { match: /\bI hear you[,.]?\s*/gi, replacement: '' },
      { match: /\bI appreciate your (frustration|concern|patience)[,.]?\s*/gi, replacement: '' },
    ],
    violation: 'Contains emotional mirroring language',
  },
}

export interface VoiceViolation {
  rule: string
  violation: string
}

export function validateVoiceRules(text: string, styleRules: string[]): VoiceViolation[] {
  const violations: VoiceViolation[] = []
  for (const rule of styleRules) {
    const spec = VOICE_RULE_SPECS[rule]
    if (!spec) continue
    if (spec.patterns.some(p => p.test(text))) {
      violations.push({ rule, violation: spec.violation })
    }
  }
  return violations
}

function cleanupAfterStrip(text: string): string {
  return text
    // Belt-and-suspenders: catch "Please [subject pronoun] [modal]" left by any future naive
    // "Please" replacement where the subject wasn't consumed by the match pattern.
    .replace(/\bPlease (you|we|they|it|he|she) (could|would|can|will|should|might|were|are)\b/gi, '')
    // Remove leading punctuation at the start of any line (always an artifact)
    .replace(/(^|\n)\s*[,;:.!?]+\s*/g, (_, nl) => nl ?? '')
    // Remove bare leading conjunction at start of line created by stripping the phrase before it
    .replace(/(^|\n)\s*(but|and|however|yet)[,]?\s+/gi, (_, nl) => nl ?? '')
    // Remove double commas left by overlapping removals
    .replace(/,\s*,/g, ',')
    // Remove period immediately followed by a comma or semicolon
    .replace(/\.[,;]/g, '.')
    // Fix double spaces
    .replace(/ {2,}/g, ' ')
    // Remove space before punctuation
    .replace(/\s+([,.:;!?])/g, '$1')
    // Ensure single space after punctuation before a word
    .replace(/([,.:;!?])(?=[A-Za-z])/g, '$1 ')
    // Remove consecutive dots/ellipses created by stripping
    .replace(/\.{2,}/g, '.')
    // Capitalize first letter of the whole string
    .replace(/^([a-z])/, c => c.toUpperCase())
    // Capitalize first letter after sentence-ending punctuation
    .replace(/([.!?]\s+)([a-z])/g, (_, punct, letter) => punct + letter.toUpperCase())
    // Remove lines that are empty or only punctuation (artifact of full-sentence removal)
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 2 && !/^[,;.\s]+$/.test(l))
    .join('\n')
    .trim()
}

export function needsRephraseCheck(text: string): boolean {
  // Detect obvious stripping artifacts: sentence starts with conjunction/comma,
  // double punctuation, or very short sentences that suggest truncation
  return (
    /^[,;]/.test(text.trim()) ||
    /\n[,;]/.test(text) ||
    /\.\s*(but|and|however)\s*\./i.test(text) ||
    /[.!?]\s{0,2}[a-z]/.test(text)
  )
}

export function stripVoiceViolations(text: string, styleRules: string[]): string {
  let result = text
  for (const rule of styleRules) {
    const spec = VOICE_RULE_SPECS[rule]
    if (!spec?.strip) continue
    for (const { match, replacement } of spec.strip) {
      result = result.replace(match, replacement)
    }
  }
  return cleanupAfterStrip(result)
}

export function buildVoiceRetryInstruction(violations: VoiceViolation[]): string {
  const ruleDescriptions = violations.map(v => `- ${v.violation}`).join('\n')
  return `\n\n[STYLE VIOLATION — REWRITE REQUIRED]\nYour response violated the user's style rules:\n${ruleDescriptions}\nRewrite strictly following these constraints. Do not include any of the flagged phrases or patterns.`
}

/**
 * Detect hallucination patterns in a response.
 * Returns flags for invented content not present in the source input.
 */
export function detectHallucinations(
  responseText: string,
  clientMessage: string,
  factToggles: FactToggles | Record<string, boolean | undefined>,
): { hasInventedNumbers: boolean; hasFakeContractRef: boolean } {
  const combined = clientMessage.toLowerCase()

  // Check for numbers not in source
  const numbersInResponse: string[] = responseText.match(/\b\d+(?:\.\d+)?\b/g) ?? []
  const numbersInSource: string[] = clientMessage.match(/\b\d+(?:\.\d+)?\b/g) ?? []
  const hasInventedNumbers = numbersInResponse.some(n => !numbersInSource.includes(n))

  // Check for contract references not supported by fact toggles
  const contractPhrases = ['per our contract', 'as agreed in writing', 'our agreement states', 'contract specifies']
  const hasFakeContractRef = contractPhrases.some(p => responseText.toLowerCase().includes(p)) &&
    !factToggles.outside_scope && !combined.includes('contract')

  return { hasInventedNumbers, hasFakeContractRef }
}

/**
 * Compute word-overlap ratio for drift detection.
 * Returns 0–1 where 1 = identical word set, 0 = completely different.
 */
export function computeDriftScore(original: string, regenerated: string): number {
  const tokenize = (s: string) => new Set(s.toLowerCase().match(/\b\w+\b/g) ?? [])
  const a = tokenize(original)
  const b = tokenize(regenerated)
  const intersection = new Set([...a].filter(w => b.has(w)))
  const union = new Set([...a, ...b])
  return union.size === 0 ? 1 : intersection.size / union.size
}
