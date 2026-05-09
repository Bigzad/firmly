import { describe, it, expect } from 'vitest'
import {
  validateVoiceRules,
  stripVoiceViolations,
  buildVoiceRetryInstruction,
  computeDriftScore,
  needsRephraseCheck,
} from '@/lib/validators'

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM 1: Style rule violation detection
// ─────────────────────────────────────────────────────────────────────────────

describe('System 1 — Voice rule violation detection', () => {
  describe('avoid_apologizing', () => {
    it('detects "I apologize"', () => {
      const violations = validateVoiceRules('I apologize for the delay.', ['avoid_apologizing'])
      expect(violations).toHaveLength(1)
      expect(violations[0].rule).toBe('avoid_apologizing')
    })

    it('detects "Sorry" at sentence start', () => {
      const violations = validateVoiceRules('Sorry for the confusion. Here is the update.', ['avoid_apologizing'])
      expect(violations).toHaveLength(1)
    })

    it('detects "my apologies" mid-sentence', () => {
      const violations = validateVoiceRules('I wanted to follow up — my apologies for not responding sooner.', ['avoid_apologizing'])
      expect(violations).toHaveLength(1)
    })

    it('detects "I\'m afraid"', () => {
      const violations = validateVoiceRules("I'm afraid this falls outside scope.", ['avoid_apologizing'])
      expect(violations).toHaveLength(1)
    })

    it('passes clean text', () => {
      const violations = validateVoiceRules('The project is complete. Payment is due.', ['avoid_apologizing'])
      expect(violations).toHaveLength(0)
    })
  })

  describe('avoid_emotional_language', () => {
    it('detects "I understand how you feel"', () => {
      const violations = validateVoiceRules('I understand how you feel about the timeline.', ['avoid_emotional_language'])
      expect(violations).toHaveLength(1)
    })

    it('detects "I can imagine"', () => {
      const violations = validateVoiceRules('I can imagine this is frustrating.', ['avoid_emotional_language'])
      expect(violations).toHaveLength(1)
    })

    it('detects "I hear you"', () => {
      const violations = validateVoiceRules('I hear you on the deadline concern.', ['avoid_emotional_language'])
      expect(violations).toHaveLength(1)
    })

    it('detects "I appreciate your patience"', () => {
      const violations = validateVoiceRules('I appreciate your patience on this matter.', ['avoid_emotional_language'])
      expect(violations).toHaveLength(1)
    })

    it('passes professional factual text', () => {
      const violations = validateVoiceRules('This request is outside the agreed scope. A new quote is required.', ['avoid_emotional_language'])
      expect(violations).toHaveLength(0)
    })
  })

  describe('always_direct', () => {
    it('detects "I just wanted to"', () => {
      const violations = validateVoiceRules('I just wanted to follow up on the invoice.', ['always_direct'])
      expect(violations).toHaveLength(1)
    })

    it('detects "I was wondering"', () => {
      const violations = validateVoiceRules('I was wondering if you could confirm by Friday.', ['always_direct'])
      expect(violations).toHaveLength(1)
    })

    it('detects "perhaps you could"', () => {
      const violations = validateVoiceRules('Perhaps you could clarify the requirements.', ['always_direct'])
      expect(violations).toHaveLength(1)
    })

    it('detects "would it be possible"', () => {
      const violations = validateVoiceRules('Would it be possible to extend the deadline?', ['always_direct'])
      expect(violations).toHaveLength(1)
    })

    it('passes direct imperative text', () => {
      const violations = validateVoiceRules('Please confirm the payment. Work resumes after receipt.', ['always_direct'])
      expect(violations).toHaveLength(0)
    })
  })

  describe('multi-rule detection', () => {
    it('detects multiple violations in one text', () => {
      const text = "I'm sorry for the delay. I understand how you feel. I was wondering if we could find a solution."
      const violations = validateVoiceRules(text, ['avoid_apologizing', 'avoid_emotional_language', 'always_direct'])
      expect(violations).toHaveLength(3)
    })

    it('returns empty array when no rules provided', () => {
      const violations = validateVoiceRules('I apologize for the mess.', [])
      expect(violations).toHaveLength(0)
    })

    it('returns empty array for unknown rules', () => {
      const violations = validateVoiceRules('I apologize.', ['nonexistent_rule'])
      expect(violations).toHaveLength(0)
    })
  })

  describe('buildVoiceRetryInstruction', () => {
    it('produces a non-empty string with violation descriptions', () => {
      const violations = [
        { rule: 'avoid_apologizing', violation: 'Contains apologetic language' },
        { rule: 'always_direct', violation: 'Contains indirect or weak phrasing' },
      ]
      const instruction = buildVoiceRetryInstruction(violations)
      expect(instruction).toContain('STYLE VIOLATION')
      expect(instruction).toContain('Contains apologetic language')
      expect(instruction).toContain('Contains indirect or weak phrasing')
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM 2: Deterministic phrase stripping (second-failure path)
// ─────────────────────────────────────────────────────────────────────────────

describe('System 2 — Deterministic phrase stripping', () => {
  describe('avoid_apologizing strip', () => {
    it('removes "I am sorry for the delay." and leaves remainder intact', () => {
      const result = stripVoiceViolations(
        "I am sorry for the delay. The project is complete.",
        ['avoid_apologizing'],
      )
      expect(result).not.toMatch(/sorry/i)
      expect(result).toContain('The project is complete')
    })

    it('removes "I apologize for the confusion." and capitalises next sentence', () => {
      const result = stripVoiceViolations(
        "I apologize for the confusion. Please find the updated files attached.",
        ['avoid_apologizing'],
      )
      expect(result).not.toMatch(/apologize/i)
      expect(result).toMatch(/^Please/)
    })

    it('replaces "I\'m afraid" with "Unfortunately"', () => {
      const result = stripVoiceViolations(
        "I'm afraid this is outside the project scope.",
        ['avoid_apologizing'],
      )
      expect(result).not.toMatch(/I'm afraid/i)
      expect(result).toContain('Unfortunately')
    })

    it('replaces "I understand your frustration" with "Noted."', () => {
      const result = stripVoiceViolations(
        "I understand your frustration. We will address this promptly.",
        ['avoid_apologizing'],
      )
      expect(result).not.toMatch(/I understand your frustration/i)
      expect(result).toContain('Noted')
    })
  })

  describe('avoid_emotional_language strip', () => {
    it('removes full opener sentence "I understand how you feel."', () => {
      const result = stripVoiceViolations(
        "I understand how you feel. This request requires a separate quote.",
        ['avoid_emotional_language'],
      )
      expect(result).not.toMatch(/I understand how you feel/i)
      expect(result).toContain('This request requires a separate quote')
    })

    it('removes "I hear you" mid-text without breaking output', () => {
      const result = stripVoiceViolations(
        "I hear you on the timeline. The work cannot begin until payment clears.",
        ['avoid_emotional_language'],
      )
      expect(result).not.toMatch(/I hear you/i)
      expect(result.length).toBeGreaterThan(10)
    })
  })

  describe('always_direct strip', () => {
    it('replaces "I just wanted to" with "I want to"', () => {
      const result = stripVoiceViolations(
        "I just wanted to follow up on the invoice status.",
        ['always_direct'],
      )
      expect(result).not.toMatch(/I just wanted to/i)
      expect(result).toContain('I want to')
    })

    it('replaces "would it be possible to" with "please"', () => {
      const result = stripVoiceViolations(
        "Would it be possible to confirm by end of day?",
        ['always_direct'],
      )
      expect(result).not.toMatch(/would it be possible to/i)
    })

    it('removes ", if that works for you" tail', () => {
      const result = stripVoiceViolations(
        "Please confirm the scope, if that works for you.",
        ['always_direct'],
      )
      expect(result).not.toMatch(/if that works for you/i)
    })

    it('"I was wondering if you could" → "Please [verb]" (not "Please you could")', () => {
      const result = stripVoiceViolations(
        "I was wondering if you could confirm the timeline.",
        ['always_direct'],
      )
      // The modal+subject is consumed — "Please confirm the timeline." is the expected output
      expect(result).not.toMatch(/I was wondering/i)
      expect(result).not.toMatch(/Please you/i)
      expect(result).toMatch(/^Please confirm/i)
    })

    it('"I was wondering if we could" does not produce "Please we could"', () => {
      // "we" is not consumed by the you-modal pattern → phrase removed, not replaced with "Please"
      const result = stripVoiceViolations(
        "I was wondering if we could find a solution.",
        ['always_direct'],
      )
      expect(result).not.toMatch(/I was wondering/i)
      expect(result).not.toMatch(/Please we/i)
      // Remainder is capitalised and readable
      expect(result.length).toBeGreaterThan(5)
      expect(result).toMatch(/^[A-Z]/)
    })

    it('mid-sentence "I was wondering if" removal leaves readable text', () => {
      const result = stripVoiceViolations(
        "The project is done. I was wondering if we could schedule a call.",
        ['always_direct'],
      )
      expect(result).not.toMatch(/I was wondering/i)
      expect(result).not.toMatch(/Please we/i)
      // Should contain the original first sentence at minimum
      expect(result).toContain('The project is done')
    })
  })

  describe('output quality after stripping', () => {
    it('does not produce leading comma or semicolon', () => {
      const result = stripVoiceViolations(
        "I'm sorry, but the scope does not include this.",
        ['avoid_apologizing'],
      )
      expect(result).not.toMatch(/^[,;]/)
    })

    it('removes leading comma even when NOT followed by a conjunction', () => {
      // "I'm sorry, the project is complete." → removes "I'm sorry" → ", the project is complete."
      // cleanup should remove the leading comma even though "the" is not a conjunction word
      const result = stripVoiceViolations(
        "I'm sorry, the project is complete.",
        ['avoid_apologizing'],
      )
      expect(result).not.toMatch(/^[,;]/)
      expect(result).toContain('project is complete')
    })

    it('removes broader leading punctuation artifacts', () => {
      const result = stripVoiceViolations(
        "I was wondering if. confirm the scope.",
        ['always_direct'],
      )
      expect(result).not.toMatch(/^[,;:.!?]/)
      expect(result).toMatch(/^Confirm the scope\./)
    })

    it('removes conjunction fragment at line start after phrase removal', () => {
      // If stripping leaves "But the scope is fixed." at start of result, "But" is removed
      const result = stripVoiceViolations(
        "I understand your frustration, but the scope is fixed.",
        ['avoid_emotional_language'],
      )
      expect(result).not.toMatch(/^But /i)
      expect(result).toContain('scope is fixed')
    })

    it('capitalises first letter of result', () => {
      const result = stripVoiceViolations(
        "I apologize. the deadline stands.",
        ['avoid_apologizing'],
      )
      expect(result).toMatch(/^[A-Z]/)
    })

    it('capitalises first letter after sentence-end punctuation', () => {
      const result = stripVoiceViolations(
        "I apologize for the delay. payment is due now.",
        ['avoid_apologizing'],
      )
      expect(result).toMatch(/Payment is due now/i)
    })

    it('does not produce double spaces', () => {
      const result = stripVoiceViolations(
        "I'm sorry for that.  The project is done.",
        ['avoid_apologizing'],
      )
      expect(result).not.toMatch(/ {2,}/)
    })

    it('does not produce double commas', () => {
      // Contrived but tests the cleanup pass
      const result = stripVoiceViolations(
        "I'm sorry, I understand your frustration, but let us proceed.",
        ['avoid_apologizing', 'avoid_emotional_language'],
      )
      expect(result).not.toMatch(/,\s*,/)
    })

    it('does not produce empty output for non-empty input with partial violations', () => {
      const result = stripVoiceViolations(
        "I apologize for the delay. Payment is due within 7 days.",
        ['avoid_apologizing'],
      )
      expect(result.trim().length).toBeGreaterThan(5)
    })

    it('"Please [subject pronoun] [modal]" artifact is caught by cleanup', () => {
      // This would be produced by a hypothetical future naive replacement;
      // the cleanup belt-and-suspenders pass should remove it.
      const result = stripVoiceViolations(
        "I was wondering if we could find a solution.",
        ['always_direct'],
      )
      expect(result).not.toMatch(/Please we could/i)
      expect(result).not.toMatch(/Please you could/i)
    })
  })

  describe('needsRephraseCheck', () => {
    it('flags text starting with a comma', () => {
      expect(needsRephraseCheck(', but the deadline stands.')).toBe(true)
    })

    it('flags text starting with a semicolon', () => {
      expect(needsRephraseCheck('; however the scope is fixed.')).toBe(true)
    })

    it('does not flag clean stripped output', () => {
      expect(needsRephraseCheck('The deadline stands. Please confirm.')).toBe(false)
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM 3: Drift detection (pure scoring function)
// ─────────────────────────────────────────────────────────────────────────────

describe('System 3 — Drift score computation', () => {
  const DRIFT_THRESHOLD = 0.3

  it('returns 1.0 for identical text', () => {
    const text = 'The scope is fixed. Payment is required before resuming.'
    expect(computeDriftScore(text, text)).toBe(1)
  })

  it('returns 0 for completely unrelated text', () => {
    const score = computeDriftScore('apple banana cherry', 'dog elephant frog')
    expect(score).toBe(0)
  })

  it('returns a score below threshold for high-drift regeneration', () => {
    const original = 'The additional work falls outside the agreed scope. A revised quote is needed before we proceed. Please confirm once you have reviewed it.'
    const drifted = 'No problem at all! I am totally flexible and can fit this in without any extra charges. Just let me know what you need done and I will get started right away.'
    const score = computeDriftScore(original, drifted)
    expect(score).toBeLessThan(DRIFT_THRESHOLD)
  })

  it('returns a score above threshold for a minor tone tweak', () => {
    const original = 'The scope does not include this. A new quote is required before I proceed.'
    const tweaked = 'This falls outside the scope. A separate quote is required before I can proceed.'
    const score = computeDriftScore(original, tweaked)
    expect(score).toBeGreaterThanOrEqual(DRIFT_THRESHOLD)
  })

  it('is case-insensitive', () => {
    const score = computeDriftScore('The Payment is Due', 'the payment is due')
    expect(score).toBe(1)
  })

  it('handles empty strings without throwing', () => {
    expect(() => computeDriftScore('', '')).not.toThrow()
    expect(() => computeDriftScore('hello', '')).not.toThrow()
    expect(() => computeDriftScore('', 'hello')).not.toThrow()
  })

  it('empty vs empty returns 1 (vacuously identical)', () => {
    expect(computeDriftScore('', '')).toBe(1)
  })
})
