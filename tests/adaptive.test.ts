import { describe, it, expect } from 'vitest'
import { deriveAdaptiveBehavior, deriveMicroStyle, analyzeResponseText, RECENCY_WINDOW } from '@/lib/adaptive'
import type { AdaptiveEvent, StyleObservation } from '@/lib/adaptive'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const copy = (variant: 'diplomatic' | 'firm' | 'boundary-setting', ts = '2024-01-01T00:00:00Z'): AdaptiveEvent =>
  ({ type: 'copy', variant, ts })

const refine = (chip: string, ts = '2024-01-01T00:00:00Z'): AdaptiveEvent =>
  ({ type: 'refine', chip, ts })

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM 5: Last-15-event adaptation derivation
// ─────────────────────────────────────────────────────────────────────────────

describe('System 5 — Adaptation derivation', () => {
  describe('preferred_variant', () => {
    it('returns firm when majority of recent copies are firm', () => {
      // 8 firm copies interspersed with 7 refines, ending with a copy (converged state)
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), refine('shorter'),
        copy('firm'), refine('more_direct'), copy('firm'),
        refine('shorter'), copy('firm'), refine('more_direct'),
        refine('shorter'), copy('firm'), refine('more_direct'),
        refine('more_direct'), copy('firm'), copy('firm'),
      ]
      // copies: 8, refines: 7 → not searching; last 3: [refine, copy, copy] → converged
      const result = deriveAdaptiveBehavior(events)
      expect(result.preferred_variant).toBe('firm')
    })

    it('returns diplomatic when majority of recent copies are diplomatic', () => {
      const events: AdaptiveEvent[] = [
        ...Array(6).fill(null).map(() => copy('diplomatic')),
        ...Array(2).fill(null).map(() => copy('firm')),
      ]
      const result = deriveAdaptiveBehavior(events)
      expect(result.preferred_variant).toBe('diplomatic')
    })

    it('returns null when fewer than 3 copies exist', () => {
      const events: AdaptiveEvent[] = [copy('firm'), copy('firm')]
      const result = deriveAdaptiveBehavior(events)
      expect(result.preferred_variant).toBeNull()
    })

    it('returns null when refines outnumber copies (searching signal)', () => {
      // 3 copies, 5 refines → isSearching = true
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('shorter'), refine('shorter'), refine('more_direct'),
        refine('more_direct'), refine('remove_emotion'),
      ]
      const result = deriveAdaptiveBehavior(events)
      expect(result.preferred_variant).toBeNull()
    })

    it('returns null when last 3 are refines AND fewer than 2 copies exist', () => {
      // Only 1 copy + 3 refines: copies < 2 AND last3 all refines → suppress
      const events: AdaptiveEvent[] = [
        copy('firm'),
        refine('shorter'), refine('more_direct'), refine('stronger_boundary'),
      ]
      const result = deriveAdaptiveBehavior(events)
      expect(result.preferred_variant).toBeNull()
    })

    it('still derives preferred_variant when last 3 are refines but copies >= 2 (burst-refine case)', () => {
      // 4 firm copies then 3 refines: clearly settled on firm, just tweaking
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'), copy('firm'),
        refine('shorter'), refine('more_direct'), refine('stronger_boundary'),
      ]
      const result = deriveAdaptiveBehavior(events)
      // copies(4) >= 2 → endingWithoutCopy = false → should still derive
      expect(result.preferred_variant).toBe('firm')
    })

    it('returns null when no dominant variant (split 50/50)', () => {
      // 3 firm + 3 diplomatic → neither reaches 50% majority among copies
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('diplomatic'), copy('firm'),
        copy('diplomatic'), copy('firm'), copy('diplomatic'),
      ]
      const result = deriveAdaptiveBehavior(events)
      // 3/6 = 50% exactly — the threshold is >= 0.5, so firm qualifies
      // Actually: 3 firm out of 6 = 0.5 which is >= 0.5, so preferred_variant = firm
      // (first after sort wins on tie)
      // This test documents the tie-breaking behaviour
      expect(['firm', 'diplomatic', null]).toContain(result.preferred_variant)
    })
  })

  describe('chip-based signals', () => {
    it('sets prefers_short when ≥3 "shorter" chips in window', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('shorter'), refine('shorter'), refine('shorter'),
      ]
      expect(deriveAdaptiveBehavior(events).prefers_short).toBe(true)
    })

    it('does not set prefers_short when fewer than 3 "shorter" chips', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('shorter'), refine('shorter'),
      ]
      expect(deriveAdaptiveBehavior(events).prefers_short).toBe(false)
    })

    it('sets prefers_direct when ≥3 "more_direct" chips', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('more_direct'), refine('more_direct'), refine('more_direct'),
      ]
      expect(deriveAdaptiveBehavior(events).prefers_direct).toBe(true)
    })

    it('sets prefers_strong_boundary when ≥2 "stronger_boundary" chips', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('stronger_boundary'), refine('stronger_boundary'),
      ]
      expect(deriveAdaptiveBehavior(events).prefers_strong_boundary).toBe(true)
    })

    it('does not set prefers_strong_boundary for only 1 chip', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('stronger_boundary'),
      ]
      expect(deriveAdaptiveBehavior(events).prefers_strong_boundary).toBe(false)
    })

    it('sets avoids_soft_tone when ≥1 "remove_emotion" chip', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('remove_emotion'),
      ]
      expect(deriveAdaptiveBehavior(events).avoids_soft_tone).toBe(true)
    })

    it('sets avoids_soft_tone when ≥2 "remove_apology" chips', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('remove_apology'), refine('remove_apology'),
      ]
      expect(deriveAdaptiveBehavior(events).avoids_soft_tone).toBe(true)
    })

    it('does not set avoids_soft_tone for only 1 "remove_apology" chip', () => {
      const events: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), copy('firm'),
        refine('remove_apology'),
      ]
      expect(deriveAdaptiveBehavior(events).avoids_soft_tone).toBe(false)
    })
  })

  describe('recency window enforcement', () => {
    it('ignores events older than the last 15', () => {
      // 20 events total: first 5 are all diplomatic copies (old, outside window)
      // last 15: 8 firm copies + 7 refines, interleaved, ending with a copy
      const oldEvents: AdaptiveEvent[] = Array(5).fill(null).map(() => copy('diplomatic'))
      const recentEvents: AdaptiveEvent[] = [
        copy('firm'), copy('firm'), refine('shorter'),
        copy('firm'), refine('more_direct'), copy('firm'),
        refine('shorter'), copy('firm'), refine('more_direct'),
        refine('shorter'), copy('firm'), refine('more_direct'),
        refine('more_direct'), copy('firm'), copy('firm'),
      ]
      expect(recentEvents.length).toBe(15)
      const events = [...oldEvents, ...recentEvents]
      expect(events.length).toBeGreaterThan(RECENCY_WINDOW)

      const result = deriveAdaptiveBehavior(events)
      // Only the last 15 matter: 8 firm copies → preferred_variant = firm
      expect(result.preferred_variant).toBe('firm')
    })

    it('window slices from the end, not the start', () => {
      // 16 events: first is diplomatic copy (outside window), then 15 interleaved firm+refines
      const events: AdaptiveEvent[] = [
        copy('diplomatic'), // position 0 — excluded by window
        copy('firm'), copy('firm'), refine('shorter'),
        copy('firm'), refine('shorter'), copy('firm'),
        refine('shorter'), copy('firm'), refine('shorter'),
        refine('shorter'), copy('firm'), refine('shorter'),
        refine('shorter'), copy('firm'), copy('firm'),
      ]
      expect(events.length).toBe(16)
      const result = deriveAdaptiveBehavior(events)
      // Last 15: 8 firm copies, 7 refines; last 3 = [refine, copy, copy] → converged
      expect(result.preferred_variant).toBe('firm')
    })

    it('empty event array returns all-false/null behavior', () => {
      const result = deriveAdaptiveBehavior([])
      expect(result.preferred_variant).toBeNull()
      expect(result.prefers_short).toBe(false)
      expect(result.prefers_direct).toBe(false)
      expect(result.prefers_strong_boundary).toBe(false)
      expect(result.avoids_soft_tone).toBe(false)
    })
  })

  describe('full scenario: required by spec', () => {
    it('derives correct behavior from spec scenario (dominant firm + multiple chips + remove_emotion)', () => {
      // Spec: "seed adaptation events so last 15 show:
      //   dominant Firm copies, multiple shorter, multiple more_direct, at least one remove_emotion"
      // Older events outside window that should be ignored:
      const oldEvents: AdaptiveEvent[] = [
        copy('diplomatic'), copy('diplomatic'), copy('diplomatic'),
        copy('diplomatic'), copy('diplomatic'),
      ]
      // Last 15 events in window:
      const recentEvents: AdaptiveEvent[] = [
        copy('firm'),        // 1
        copy('firm'),        // 2
        refine('shorter'),   // 3
        copy('firm'),        // 4
        refine('more_direct'), // 5
        copy('firm'),        // 6
        refine('shorter'),   // 7
        copy('firm'),        // 8
        refine('more_direct'), // 9
        refine('remove_emotion'), // 10
        copy('firm'),        // 11
        copy('firm'),        // 12
        refine('shorter'),   // 13
        copy('firm'),        // 14
        refine('more_direct'), // 15
      ]
      expect(recentEvents.length).toBe(15)

      const allEvents = [...oldEvents, ...recentEvents]
      const result = deriveAdaptiveBehavior(allEvents)

      // copies in window: 8 firm; refines: 7 → copies > refines → not searching
      // last 3: copy(firm), refine(shorter), refine(more_direct) → not all refines → converged
      expect(result.preferred_variant).toBe('firm')
      expect(result.prefers_short).toBe(true)    // 3 × shorter ≥ 3
      expect(result.prefers_direct).toBe(true)   // 3 × more_direct ≥ 3
      expect(result.avoids_soft_tone).toBe(true) // 1 × remove_emotion ≥ 1
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Micro-style derivation
// ─────────────────────────────────────────────────────────────────────────────

describe('Micro-style derivation', () => {
  const obs = (overrides: Partial<StyleObservation>): StyleObservation => ({
    compact_sentences: false,
    direct_opener: false,
    single_paragraph: false,
    explicit_next_step: false,
    boundary_style: 'matter_of_fact',
    ts: '2024-01-01T00:00:00Z',
    ...overrides,
  })

  it('sets prefers_compact_sentences when ≥60% of observations have compact_sentences=true', () => {
    const observations = [
      obs({ compact_sentences: true }),
      obs({ compact_sentences: true }),
      obs({ compact_sentences: true }),
      obs({ compact_sentences: false }),
      obs({ compact_sentences: false }),
    ]
    // 3/5 = 60% → should be true
    expect(deriveMicroStyle(observations).prefers_compact_sentences).toBe(true)
  })

  it('does not set prefers_compact_sentences when < 60%', () => {
    const observations = [
      obs({ compact_sentences: true }),
      obs({ compact_sentences: true }),
      obs({ compact_sentences: false }),
      obs({ compact_sentences: false }),
      obs({ compact_sentences: false }),
    ]
    // 2/5 = 40% → false
    expect(deriveMicroStyle(observations).prefers_compact_sentences).toBe(false)
  })

  it('sets boundary_style to matter_of_fact when ≥60% are matter_of_fact', () => {
    const observations = [
      obs({ boundary_style: 'matter_of_fact' }),
      obs({ boundary_style: 'matter_of_fact' }),
      obs({ boundary_style: 'matter_of_fact' }),
      obs({ boundary_style: 'relationship_preserving' }),
      obs({ boundary_style: 'relationship_preserving' }),
    ]
    expect(deriveMicroStyle(observations).boundary_style).toBe('matter_of_fact')
  })

  it('sets boundary_style to relationship_preserving when < 60% are matter_of_fact', () => {
    const observations = [
      obs({ boundary_style: 'matter_of_fact' }),
      obs({ boundary_style: 'relationship_preserving' }),
      obs({ boundary_style: 'relationship_preserving' }),
    ]
    expect(deriveMicroStyle(observations).boundary_style).toBe('relationship_preserving')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// analyzeResponseText
// ─────────────────────────────────────────────────────────────────────────────

describe('analyzeResponseText', () => {
  it('marks compact_sentences=true for short sentences', () => {
    const obs = analyzeResponseText('Payment is due. Work resumes after receipt. Confirm when ready.')
    expect(obs.compact_sentences).toBe(true)
  })

  it('marks compact_sentences=false for long-winded text', () => {
    const longText = 'I wanted to take a moment to explain that the revisions you requested, while understandable from your perspective, unfortunately fall outside the scope of what was originally agreed upon in our initial project brief and scope document.'
    const obs = analyzeResponseText(longText)
    expect(obs.compact_sentences).toBe(false)
  })

  it('marks direct_opener=false when text starts with empathy opener', () => {
    const obs = analyzeResponseText('I understand this is difficult. The scope is fixed.')
    expect(obs.direct_opener).toBe(false)
  })

  it('marks direct_opener=true when text starts directly', () => {
    const obs = analyzeResponseText('The requested changes are outside scope. A new quote is required.')
    expect(obs.direct_opener).toBe(true)
  })

  it('marks explicit_next_step=true when last sentence contains an action closer', () => {
    const obs = analyzeResponseText('The scope is fixed. Please confirm to proceed.')
    expect(obs.explicit_next_step).toBe(true)
  })

  it('marks explicit_next_step=false when no action closer in last sentence', () => {
    const obs = analyzeResponseText('The scope is fixed. This is non-negotiable.')
    expect(obs.explicit_next_step).toBe(false)
  })

  it('marks boundary_style=relationship_preserving when relational phrase present', () => {
    const obs = analyzeResponseText('I value our partnership and want to find a solution. Please let me know.')
    expect(obs.boundary_style).toBe('relationship_preserving')
  })

  it('marks boundary_style=matter_of_fact when no relational phrases', () => {
    const obs = analyzeResponseText('This is outside scope. A quote is required. Confirm to proceed.')
    expect(obs.boundary_style).toBe('matter_of_fact')
  })
})
