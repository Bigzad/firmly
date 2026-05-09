import type { AdaptiveBehavior, MicroStyleProfile } from './types'

// ─── Types ────────────────────────────────────────────────────────────────────

export type StyleObservation = {
  compact_sentences: boolean
  direct_opener: boolean
  single_paragraph: boolean
  explicit_next_step: boolean
  boundary_style: 'matter_of_fact' | 'relationship_preserving'
  ts: string
}

export type AdaptiveEvent =
  | { type: 'copy'; variant: 'diplomatic' | 'firm' | 'boundary-setting'; ts: string }
  | { type: 'refine'; chip: string; ts: string }

// ─── Constants ────────────────────────────────────────────────────────────────

export const STYLE_WINDOW = 15
export const RECENCY_WINDOW = 15

const EMPATHY_OPENERS = ['i understand', 'i see that', 'thank you for', 'i hear you', 'i appreciate', 'i know this']
const ACTION_CLOSERS = ['please', 'once ', 'when ', 'contact', 'let me know', 'reach out', 'proceed', 'confirm']
const RELATIONAL_PHRASES = ['valued', 'partnership', 'relationship', 'looking forward', 'appreciate our', 'hope we']

// ─── Style Observation Derivation ─────────────────────────────────────────────

export function analyzeResponseText(text: string): StyleObservation {
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [text]
  const totalWords = sentences.reduce((n, s) => n + s.trim().split(/\s+/).length, 0)
  const avgWords = totalWords / (sentences.length || 1)

  const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 0)

  const firstSentenceLower = (sentences[0] ?? '').toLowerCase().trim()
  const directOpener = !EMPATHY_OPENERS.some(e => firstSentenceLower.startsWith(e))

  const lastSentenceLower = (sentences[sentences.length - 1] ?? '').toLowerCase()
  const explicitNextStep = ACTION_CLOSERS.some(p => lastSentenceLower.includes(p))

  const textLower = text.toLowerCase()
  const boundaryStyle = RELATIONAL_PHRASES.some(p => textLower.includes(p))
    ? 'relationship_preserving' as const
    : 'matter_of_fact' as const

  return {
    compact_sentences: avgWords < 20,
    direct_opener: directOpener,
    single_paragraph: paragraphs.length <= 1,
    explicit_next_step: explicitNextStep,
    boundary_style: boundaryStyle,
    ts: new Date().toISOString(),
  }
}

// ─── Micro Style Profile Derivation ───────────────────────────────────────────

export function deriveMicroStyle(observations: StyleObservation[]): MicroStyleProfile {
  const n = observations.length
  const majority = (count: number) => count / n >= 0.6

  const mofCount = observations.filter(o => o.boundary_style === 'matter_of_fact').length

  return {
    prefers_compact_sentences: majority(observations.filter(o => o.compact_sentences).length),
    prefers_direct_openers: majority(observations.filter(o => o.direct_opener).length),
    prefers_single_paragraph: majority(observations.filter(o => o.single_paragraph).length),
    prefers_explicit_next_step: majority(observations.filter(o => o.explicit_next_step).length),
    boundary_style: mofCount / n >= 0.6 ? 'matter_of_fact' : 'relationship_preserving',
  }
}

// ─── Adaptive Behavior Derivation ─────────────────────────────────────────────

export function deriveAdaptiveBehavior(events: AdaptiveEvent[]): AdaptiveBehavior {
  const recent = events.slice(-RECENCY_WINDOW)

  const copies = recent.filter(e => e.type === 'copy') as Array<{ type: 'copy'; variant: string; ts: string }>
  const refines = recent.filter(e => e.type === 'refine') as Array<{ type: 'refine'; chip: string; ts: string }>
  const chipCount = (id: string) => refines.filter(r => r.chip === id).length

  // Negative signal 1: user is refining more than copying → still searching, don't lock in preference
  const isSearching = refines.length > copies.length

  // Negative signal 2: last 3 events are all refines AND the window has very few copies.
  // A user who copied 6 times and then ran 3 refines is tweaking, not searching — their
  // preference is still clear. Only suppress when we also lack copy evidence (< 2 copies).
  const last3 = recent.slice(-3)
  const last3AllRefines = last3.length === 3 && last3.every(e => e.type === 'refine')
  const endingWithoutCopy = last3AllRefines && copies.length < 2

  // Preferred variant: derive only when user has settled (not searching)
  let preferred_variant: AdaptiveBehavior['preferred_variant'] = null
  if (!isSearching && !endingWithoutCopy && copies.length >= 3) {
    const counts: Record<string, number> = {}
    for (const e of copies) counts[e.variant] = (counts[e.variant] ?? 0) + 1
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    if (top[1] / copies.length >= 0.5) preferred_variant = top[0] as 'diplomatic' | 'firm' | 'boundary-setting'
  }

  return {
    preferred_variant,
    prefers_short: chipCount('shorter') >= 3,
    prefers_direct: chipCount('more_direct') >= 3,
    prefers_strong_boundary: chipCount('stronger_boundary') >= 2,
    avoids_soft_tone: chipCount('remove_emotion') >= 1 || chipCount('remove_apology') >= 2,
  }
}
