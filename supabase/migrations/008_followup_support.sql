-- ══════════════════════════════════════════════════════════════════════════════
-- Migration 008: Follow-up Response Support
--
-- Adds:
--   1. parent_generation_id, parent_tone_variant, stance_summary columns on generations
--   2. Index for follow-up lookups
--   3. 'followup' and 'followup_refund' operations for credits_ledger
--   4. restore_credit() RPC for refunding a deducted credit on failure
--
-- Safe to rerun: all statements use IF EXISTS / IF NOT EXISTS / OR REPLACE.
-- ══════════════════════════════════════════════════════════════════════════════


-- ── 1. Follow-up columns on generations ───────────────────────────────────────

ALTER TABLE public.generations
  ADD COLUMN IF NOT EXISTS parent_generation_id uuid
    REFERENCES public.generations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS parent_tone_variant text
    CHECK (parent_tone_variant IN ('diplomatic', 'firm', 'boundary-setting')),
  ADD COLUMN IF NOT EXISTS stance_summary text;

CREATE INDEX IF NOT EXISTS generations_parent_idx
  ON public.generations(parent_generation_id)
  WHERE parent_generation_id IS NOT NULL;


-- ── 2. Expand credits_ledger operation CHECK ───────────────────────────────────
--
-- The original CHECK from migration 006 did not include 'followup' or
-- 'followup_refund'. Drop and recreate with the full set.

ALTER TABLE public.credits_ledger
  DROP CONSTRAINT IF EXISTS credits_ledger_operation_check;

ALTER TABLE public.credits_ledger
  ADD CONSTRAINT credits_ledger_operation_check CHECK (
    operation IN (
      'signup_bonus',
      'generate',
      'regenerate',
      'followup',
      'followup_refund',
      'purchase',
      'admin_adjustment',
      'subscription_activation',
      'subscription_renewal',
      'subscription_cancelled',
      'plan_changed',
      'payment_recovered'
    )
  );


-- ── 3. restore_credit() — refund RPC ─────────────────────────────────────────
--
-- Used when a credit was deducted for a follow-up but the generation failed
-- (Claude error, pipeline timeout, DB insert error). Restores one credit.
--
-- Returns the new credits_remaining after restore.
-- Callable by service_role only (same pattern as deduct_credit).

CREATE OR REPLACE FUNCTION public.restore_credit(p_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_balance integer;
BEGIN
  UPDATE public.subscriptions
  SET    credits_remaining = credits_remaining + 1,
         updated_at        = now()
  WHERE  id = p_user_id
  RETURNING credits_remaining INTO v_balance;

  RETURN COALESCE(v_balance, 0);
END;
$$;

REVOKE ALL     ON FUNCTION public.restore_credit(uuid) FROM PUBLIC;
REVOKE ALL     ON FUNCTION public.restore_credit(uuid) FROM anon;
REVOKE ALL     ON FUNCTION public.restore_credit(uuid) FROM authenticated;
GRANT  EXECUTE ON FUNCTION public.restore_credit(uuid) TO service_role;
