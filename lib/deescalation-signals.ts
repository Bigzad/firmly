import type { ToneVariant } from './types'

export type DeescalationSignals = {
  progressFrustration: boolean
}

export function analyzeDeescalationSignals(clientMessage?: string): DeescalationSignals {
  const text = (clientMessage ?? '').toLowerCase()

  return {
    progressFrustration: /\b(taking longer|longer than expected|not further along|move faster|moving faster|progress|behind|slow|slower|stalled|not moving|delayed|delay)\b/.test(text),
  }
}

export function buildDeescalationReply(tone: ToneVariant, clientMessage?: string): string {
  const signals = analyzeDeescalationSignals(clientMessage)

  if (signals.progressFrustration) {
    // Neutral status-reset framing: avoid "delay", "slowing progress", "holding progress up"
    // — those phrasings tacitly accept the client's framing as confirmed fault. State what
    // the update will cover (completed work, in-progress work, next steps) without admitting
    // an objective slowdown that may not exist.
    if (tone === 'diplomatic') {
      return "That's not the experience I want either. I'll send a clear status update on where things stand, what's been completed, and what happens next."
    }

    if (tone === 'firm') {
      return "I hear the frustration. I'll send a clear status update on where things stand, what's been completed, and what happens next."
    }

    return "I hear the frustration. I'll send a clear status update with where things stand, what's been completed, and the next step."
  }

  if (tone === 'diplomatic') {
    return "I hear the frustration. Send over the specific concerns about what's not landing, and I'll address them directly."
  }

  if (tone === 'firm') {
    return "I hear the frustration. Point me to the specific area that isn't working and I'll respond directly."
  }

  return "I hear the frustration. Tell me specifically what's not working and I'll respond."
}

export function deescalationReplyCoversSignals(reply: string, clientMessage?: string): boolean {
  const signals = analyzeDeescalationSignals(clientMessage)
  if (!signals.progressFrustration) return true

  const text = reply.toLowerCase()
  const asksForSpecifics =
    /\b(send over|point me to|tell me|flag)\b.{0,80}\b(specific|where|area|points?|concerns?)\b/.test(text) ||
    /\bwhere\b.{0,60}\b(stalled|behind|dropped off|not working)\b/.test(text)

  // Accepts both legacy phrasings and neutral framing (what's been completed / in progress).
  const offersStatusReset =
    /\b(status update|where things stand|what'?s slowing|what is slowing|what'?s holding|what is holding|what happens next|next step|what'?s been completed|what is completed|what'?s in progress|what is in progress|what'?s done)\b/.test(text)

  return offersStatusReset && !asksForSpecifics
}
