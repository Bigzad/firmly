import { describe, it, expect } from 'vitest'
import {
  PLAN_CREDITS,
  buildPlanUpdatePayload,
  buildNewSubscriptionPayload,
} from '@/lib/subscription'

const NOW = '2024-06-01T00:00:00Z'

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM 4: Plan upgrade webhook credit logic
// ─────────────────────────────────────────────────────────────────────────────

describe('System 4 — Plan upgrade credit logic', () => {
  describe('PLAN_CREDITS map', () => {
    it('starter has 40 credits', () => {
      expect(PLAN_CREDITS.starter.credits).toBe(40)
      expect(PLAN_CREDITS.starter.plan).toBe('starter')
    })

    it('pro has 150 credits', () => {
      expect(PLAN_CREDITS.pro.credits).toBe(150)
      expect(PLAN_CREDITS.pro.plan).toBe('pro')
    })
  })

  describe('buildPlanUpdatePayload — upgrade from starter to pro', () => {
    it('sets credits_remaining to pro allocation (150), not additive', () => {
      const payload = buildPlanUpdatePayload('starter', 'pro', NOW)
      expect(payload).not.toBeNull()
      // Must be SET to 150, not 40 + 150 = 190
      expect(payload!.credits_remaining).toBe(150)
    })

    it('sets monthly_credits to pro allocation', () => {
      const payload = buildPlanUpdatePayload('starter', 'pro', NOW)
      expect(payload!.monthly_credits).toBe(150)
    })

    it('updates billing_cycle_start to now', () => {
      const payload = buildPlanUpdatePayload('starter', 'pro', NOW)
      expect(payload!.billing_cycle_start).toBe(NOW)
    })

    it('sets plan field to "pro"', () => {
      const payload = buildPlanUpdatePayload('starter', 'pro', NOW)
      expect(payload!.plan).toBe('pro')
    })

    it('does not include updated_at — caller sets it at write time', () => {
      const payload = buildPlanUpdatePayload('starter', 'pro', NOW)
      expect(payload).not.toHaveProperty('updated_at')
    })
  })

  describe('buildPlanUpdatePayload — downgrade from pro to starter', () => {
    it('sets credits_remaining to starter allocation (40), not carried-over pro balance', () => {
      const payload = buildPlanUpdatePayload('pro', 'starter', NOW)
      expect(payload).not.toBeNull()
      expect(payload!.credits_remaining).toBe(40)
    })

    it('resets billing_cycle_start', () => {
      const payload = buildPlanUpdatePayload('pro', 'starter', NOW)
      expect(payload!.billing_cycle_start).toBe(NOW)
    })
  })

  describe('buildPlanUpdatePayload — no-op cases', () => {
    it('returns null when plan is unchanged (starter → starter)', () => {
      const payload = buildPlanUpdatePayload('starter', 'starter', NOW)
      expect(payload).toBeNull()
    })

    it('returns null when plan is unchanged (pro → pro)', () => {
      const payload = buildPlanUpdatePayload('pro', 'pro', NOW)
      expect(payload).toBeNull()
    })

    it('returns null for unknown plan ID', () => {
      const payload = buildPlanUpdatePayload('starter', 'enterprise', NOW)
      expect(payload).toBeNull()
    })

    it('returns null when newPlanId is empty string', () => {
      const payload = buildPlanUpdatePayload('starter', '', NOW)
      expect(payload).toBeNull()
    })
  })

  describe('buildPlanUpdatePayload — upgrade from free/null', () => {
    it('handles null currentPlan (new subscription)', () => {
      const payload = buildPlanUpdatePayload(null, 'pro', NOW)
      expect(payload).not.toBeNull()
      expect(payload!.credits_remaining).toBe(150)
    })

    it('handles "free" currentPlan upgrading to starter', () => {
      const payload = buildPlanUpdatePayload('free', 'starter', NOW)
      expect(payload).not.toBeNull()
      expect(payload!.credits_remaining).toBe(40)
    })
  })

  describe('buildNewSubscriptionPayload — checkout.session.completed', () => {
    it('sets credits to full plan allocation, not additive', () => {
      const result = buildNewSubscriptionPayload('user-123', 'pro', 'cus_abc', NOW)
      expect(result).not.toBeNull()
      expect(result!.subscription).toMatchObject({
        id: 'user-123',
        plan: 'pro',
        credits_remaining: 150,
        monthly_credits: 150,
        billing_cycle_start: NOW,
        stripe_customer_id: 'cus_abc',
      })
    })

    it('ledgerDelta equals plan credits (positive, not subtracted from existing)', () => {
      const result = buildNewSubscriptionPayload('user-123', 'starter', 'cus_abc', NOW)
      expect(result!.ledgerDelta).toBe(40)
      expect(result!.balanceAfter).toBe(40)
    })

    it('returns null for unknown package', () => {
      const result = buildNewSubscriptionPayload('user-123', 'unknown_plan', null, NOW)
      expect(result).toBeNull()
    })

    it('handles null stripe customer ID', () => {
      const result = buildNewSubscriptionPayload('user-123', 'pro', null, NOW)
      expect(result!.subscription).toMatchObject({ stripe_customer_id: null })
    })

    it('does not include updated_at — caller sets it at write time', () => {
      const result = buildNewSubscriptionPayload('user-123', 'pro', null, NOW)
      expect(result!.subscription).not.toHaveProperty('updated_at')
    })

    it('does not carry over any existing balance (always resets to plan allocation)', () => {
      // If a user somehow had 200 credits and buys a starter plan,
      // their balance should be set to 40, not 200+40=240.
      // This test documents the intent: balanceAfter = plan allocation only.
      const result = buildNewSubscriptionPayload('user-123', 'starter', null, NOW)
      expect(result!.balanceAfter).toBe(40)
      // The webhook handler is responsible for not reading old balance —
      // the pure function never receives it, so it cannot accidentally add it.
    })
  })
})
