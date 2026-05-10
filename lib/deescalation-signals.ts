import type { ToneVariant } from './types'

export type DeescalationSignals = {
  progressFrustration: boolean
  paymentLeverage: boolean
  scopePressure: boolean
  refusalToDiscussTerms: boolean
  commercialRisk: boolean
}

export function analyzeDeescalationSignals(clientMessage?: string): DeescalationSignals {
  const text = (clientMessage ?? '').toLowerCase()
  const paymentLeverage = (
    /\b(pay|payment|paid|invoice|balance)\b.{0,80}\b(after|later|once|when|finish|done|complete|completed)\b/.test(text) ||
    /\b(after|later|once|when|finish|done|complete|completed)\b.{0,80}\b(pay|payment|paid|invoice|balance)\b/.test(text)
  )
  const scopePressure = (
    /\b(extra|additional|another|more|new)\b.{0,60}\b(change|changes|revision|revisions|page|pages|feature|features|work|task|tasks|round|rounds)\b/.test(text) ||
    /\b(don'?t|do not|won'?t|will not|stop|no more|just|already explained|not discussing|not going to discuss|refusing to discuss|don'?t make this about)\b.{0,80}\b(scope|milestone|brief)\b.{0,80}\b(discuss|discussion|talk|talking|debate|debating|negotiate|negotiating)\b/.test(text)
  )
  const refusalToDiscussTerms = (
    /\b(don'?t|do not)\s+want to\b.{0,50}\b(discuss|talk about|keep discussing|keep talking about)\b.{0,80}\b(scope|payment|milestones?|terms)\b/.test(text) ||
    /\b(not discussing|not going to discuss|won'?t discuss|will not discuss|refuse to discuss|refusing to discuss|done discussing)\b.{0,80}\b(scope|payment|milestones?|terms)\b/.test(text) ||
    /\bstop\b.{0,30}\b(discussing|bringing up)\b.{0,80}\b(scope|payment|milestones?|terms)\b/.test(text) ||
    /\bno more\b.{0,40}\b(scope|payment|milestones?|terms)\b.{0,20}\b(discussion|talk|conversation)\b/.test(text)
  )

  return {
    progressFrustration: /\b(taking longer|longer than expected|not further along|move faster|moving faster|progress|behind|slow|slower|stalled|not moving|delayed|delay)\b/.test(text),
    paymentLeverage,
    scopePressure,
    refusalToDiscussTerms,
    commercialRisk: paymentLeverage || scopePressure || refusalToDiscussTerms,
  }
}

export function buildDeescalationReply(tone: ToneVariant, clientMessage?: string): string {
  const signals = analyzeDeescalationSignals(clientMessage)

  if (signals.commercialRisk) {
    if (tone === 'diplomatic') {
      if (signals.paymentLeverage && signals.scopePressure) {
        return "Understood — I want to keep this clear and constructive. I can't continue with extra changes under payment-after terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."
      }
      return "Understood — I want to keep this clear and constructive. Work can't continue under those terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."
    }

    if (tone === 'firm') {
      return "Understood. Work can't continue under those terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."
    }

    return "Understood. Work can't continue under those terms. I'll send a concise status update with what's complete, what remains, and the next controlled step."
  }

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
  if (signals.commercialRisk) {
    const text = reply.toLowerCase()
    const controlledAcknowledgment = /\b(understood|i hear|clear and constructive|frustration)\b/.test(text)
    const blocksTerms =
      /\b(can'?t|cannot|won'?t|will not|not)\b.{0,60}\b(continue|continuing|move forward|proceed)\b.{0,80}\b(terms|payment-after|extra changes|scope|payment)\b/.test(text) ||
      /\b(terms|payment-after|extra changes|scope|payment)\b.{0,80}\b(can'?t|cannot|won'?t|will not|not)\b.{0,60}\b(continue|continuing|move forward|proceed)\b/.test(text)
    const offersStatusReset = /\b(status update|what'?s complete|what is complete|what remains|next controlled step|next step|where things stand)\b/.test(text)
    const quoteOrPricing = /\b(quote|pricing|proposal|estimate)\b/.test(text)

    return controlledAcknowledgment && blocksTerms && offersStatusReset && !quoteOrPricing
  }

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
