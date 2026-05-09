import type { ToneVariant } from './types'

export type ExpectationSignals = {
  asksProgressStatus: boolean
  wantsDailyUpdates: boolean
  wantsEveryChangeUpdates: boolean
  wantsUpdateContents: boolean
  wantsPreapproval: boolean
  wantsCloseInvolvement: boolean
}

export function analyzeExpectationSignals(clientMessage?: string): ExpectationSignals {
  const text = (clientMessage ?? '').toLowerCase()

  return {
    asksProgressStatus: /\b(any progress|progress yet|checking in|checking again|update)\b/.test(text),
    wantsDailyUpdates: /\b(end[- ]of[- ]day|eod|daily|each day|every day|end of each day|end of every day)\b/.test(text),
    wantsEveryChangeUpdates: /\b(whenever you make changes|whenever you make a change|after every change|after each change|every individual change|every change|as you make changes)\b/.test(text),
    wantsUpdateContents: /\b(what changed|what'?s changed|changed).{0,80}\b(working on next|next|unsure|uncertain|open questions|questions|blockers?)\b/.test(text) ||
      /\b(working on next|what'?s next|anything you'?re unsure about|open questions|blockers?)\b/.test(text),
    wantsPreapproval: /\b(run (them|it|design decisions?|decisions?) by me|before applying|before you apply|approve|approval|sign off|check with me first|before making design decisions?)\b/.test(text),
    wantsCloseInvolvement: /\b(stay closely involved|avoid surprises|stay aligned|make sure we stay aligned|wrong direction|closely involved)\b/.test(text),
  }
}

export function hasSpecificExpectationSignals(signals: ExpectationSignals): boolean {
  return (
    signals.wantsDailyUpdates ||
    signals.wantsEveryChangeUpdates ||
    signals.wantsUpdateContents ||
    signals.wantsPreapproval ||
    signals.wantsCloseInvolvement
  )
}

function updateCadenceSentence(signals: ExpectationSignals, tone: ToneVariant): string {
  if (signals.wantsDailyUpdates) {
    const details = signals.wantsUpdateContents
      ? ', covering what changed, what is next, and any open questions'
      : ''
    return `I can send concise end-of-day updates when there are meaningful changes${details}.`
  }

  if (tone === 'boundary-setting') {
    return 'Updates will happen at clear review points, not after every change.'
  }

  return 'Updates will happen at clear review points, not after every individual change.'
}

function decisionSentence(signals: ExpectationSignals, tone: ToneVariant): string | null {
  if (!signals.wantsPreapproval) return null

  if (tone === 'diplomatic') {
    return "I won't pause for every small design decision, but I'll flag major direction changes before applying them so we stay aligned."
  }

  if (tone === 'firm') {
    return "Major design-direction changes will be flagged before they're applied; smaller execution decisions won't pause for approval."
  }

  return "Every small design decision won't wait for approval; major direction changes will be flagged before they're applied."
}

function nextUpdateSentence(signals: ExpectationSignals): string {
  if (signals.wantsDailyUpdates) {
    return "I'll send the next update once there is meaningful progress to review."
  }

  return "I'll send the next update once this round is ready for review."
}

export function buildExpectationReply(tone: ToneVariant, clientMessage?: string): string {
  const signals = analyzeExpectationSignals(clientMessage)
  const cadence = updateCadenceSentence(signals, tone)
  const decision = decisionSentence(signals, tone)
  const next = nextUpdateSentence(signals)

  if (tone === 'diplomatic') {
    const opener = signals.asksProgressStatus || hasSpecificExpectationSignals(signals)
      ? 'Thanks for checking in on the update process.'
      : 'Got it on the update process.'
    return [opener, cadence, decision, next].filter(Boolean).join(' ')
  }

  if (tone === 'firm') {
    return [cadence, decision, next].filter(Boolean).join(' ')
  }

  return [cadence, decision, next].filter(Boolean).join(' ')
}

export function expectationReplyCoversSignals(reply: string, clientMessage?: string): boolean {
  const signals = analyzeExpectationSignals(clientMessage)
  if (!hasSpecificExpectationSignals(signals)) return true

  const text = reply.toLowerCase()

  if (signals.wantsDailyUpdates && !/\b(end[- ]of[- ]day|daily|meaningful (changes|progress))\b/.test(text)) {
    return false
  }

  if (signals.wantsEveryChangeUpdates && !/\b(not after every|not after each|rather than after every|instead of after every|clear review points?)\b/.test(text)) {
    return false
  }

  if (signals.wantsUpdateContents) {
    const covered = [
      /\bwhat changed|changed\b/.test(text),
      /\bwhat'?s next|what is next|next\b/.test(text),
      /\bopen questions|questions|unsure|uncertain|blockers?\b/.test(text),
    ].filter(Boolean).length

    if (covered < 2) return false
  }

  if (signals.wantsPreapproval && !/\b(major|direction|design|decision|approval|approve|applying|applied|flag)\b/.test(text)) {
    return false
  }

  if (signals.wantsCloseInvolvement && !/\b(aligned|surprises|direction|major|review|focused)\b/.test(text)) {
    return false
  }

  return true
}
