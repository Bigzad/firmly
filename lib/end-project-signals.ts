import type { ToneVariant } from './types'

export type EndProjectSignals = {
  conflictClose: boolean
  extraWorkPressure: boolean
  payAfterPressure: boolean
  rejectsScopeProcess: boolean
}

export function analyzeEndProjectSignals(clientMessage?: string): EndProjectSignals {
  const text = (clientMessage ?? '').toLowerCase()
  const extraWorkPressure = /\b(extra|additional|more|new)\b.{0,35}\b(changes?|updates?|revisions?|work|items?)\b/.test(text)
  const payAfterPressure =
    /\b(pay|payment|send payment|remaining payment|balance)\b.{0,35}\b(after|later|once|when)\b/.test(text) ||
    /\b(after|later|once|when)\b.{0,35}\b(pay|payment|paid|balance)\b/.test(text)
  const rejectsScopeProcess =
    /\b(don'?t|do not|won'?t|will not|no longer)\b.{0,70}\b(discuss|discussing|talk about|go over)\b.{0,35}\b(scope|milestones?|terms|payment)\b/.test(text) ||
    /\b(just finish|already explained|stop discussing|keep discussing)\b/.test(text)

  return {
    conflictClose: (extraWorkPressure && payAfterPressure) || (extraWorkPressure && rejectsScopeProcess) || (payAfterPressure && rejectsScopeProcess),
    extraWorkPressure,
    payAfterPressure,
    rejectsScopeProcess,
  }
}

export function buildEndProjectReply(tone: ToneVariant, clientMessage?: string): string {
  const signals = analyzeEndProjectSignals(clientMessage)

  if (signals.conflictClose) {
    if (tone === 'diplomatic') {
      return "I can't continue with additional changes while scope and payment terms are being rejected. I'll close the project at this stage and send the completed work to date with a handoff summary."
    }

    if (tone === 'firm') {
      return "I won't continue under those terms. I'm closing the project at this stage, and I'll send the completed work to date with a handoff summary."
    }

    return "I'm not continuing under those terms. The project is closing at this stage, and I'll send the completed work to date."
  }

  if (tone === 'diplomatic') {
    return "Understood. I'll close things out on my end and prepare a summary of the completed work so we can wrap this up cleanly."
  }

  if (tone === 'firm') {
    return "Understood. I'll close out the project and send a summary of what's been completed."
  }

  return "Understood. The project will be closed at this stage. I'll send a summary of the completed work."
}

export function endProjectReplyCoversSignals(reply: string, clientMessage?: string): boolean {
  const signals = analyzeEndProjectSignals(clientMessage)
  if (!signals.conflictClose) return true

  const text = reply.toLowerCase()
  const refusesTerms =
    /\b(can'?t|cannot|won'?t|will not|not)\b.{0,50}\b(continue|continuing|move forward|proceed)\b/.test(text) ||
    /\bnot continuing under those terms\b/.test(text)
  const namesTerms =
    /\b(under those terms|scope and payment terms|scope\/payment terms|additional changes|extra changes)\b/.test(text)
  const closesProject =
    /\b(close|closing|closed|project is closing|project will be closed)\b/.test(text)
  const handoff =
    /\b(completed work|work completed|completed to date|handoff|summary)\b/.test(text)

  return refusesTerms && namesTerms && closesProject && handoff
}
