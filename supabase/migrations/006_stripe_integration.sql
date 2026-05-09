-- ══════════════════════════════════════════════════════════════════════════════
-- Migration 006: Stripe Integration
-- Adds payment_past_due, stripe_subscription_status to subscriptions;
-- external_reference_id + updated operation CHECK to credits_ledger;
-- creates stripe_events idempotency table;
-- decommissions old monthly reset function.
-- Safe to rerun: uses IF NOT EXISTS / IF EXISTS guards throughout.
-- ══════════════════════════════════════════════════════════════════════════════


-- ── subscriptions: new columns ─────────────────────────────────────────────

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS payment_past_due boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_subscription_status text;


-- ── credits_ledger: external_reference_id + expanded operation CHECK ────────

ALTER TABLE public.credits_ledger
  ADD COLUMN IF NOT EXISTS external_reference_id text;

-- Drop the constraint added in migration 005 (had fewer allowed operations)
ALTER TABLE public.credits_ledger
  DROP CONSTRAINT IF EXISTS ledger_operation_check;

ALTER TABLE public.credits_ledger
  ADD CONSTRAINT ledger_operation_check
    CHECK (operation IN (
      'signup_bonus',
      'generate',
      'regenerate',
      'purchase',
      'admin_adjustment',
      'subscription_activation',
      'subscription_renewal',
      'subscription_cancelled',
      'plan_changed',
      'payment_recovered'
    ));

-- Scoped dedup per (operation, external_reference_id).
-- Prevents duplicate ledger rows when a webhook handler retries after a partial failure.
-- Treating 23505 from this index as "already applied on a previous attempt" makes
-- all handlers fully idempotent under Stripe retries.
CREATE UNIQUE INDEX IF NOT EXISTS credits_ledger_op_ref_uidx
  ON public.credits_ledger (operation, external_reference_id)
  WHERE external_reference_id IS NOT NULL;


-- ── stripe_events: status-based idempotency table ──────────────────────────

CREATE TABLE IF NOT EXISTS public.stripe_events (
  stripe_event_id       text        NOT NULL,
  event_type            text        NOT NULL,
  object_id             text        NOT NULL,
  status                text        NOT NULL DEFAULT 'processing'
                                    CHECK (status IN ('processing', 'processed', 'failed')),
  last_error            text,
  processing_started_at timestamptz NOT NULL DEFAULT now(),
  processed_at          timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (stripe_event_id)
);

-- Hard DB-level guarantee: only one invoice.paid event can reach 'processed'
-- per invoice (object_id). When a second concurrent handler tries to UPDATE
-- status to 'processed' for the same object_id, this index blocks it with 23505.
CREATE UNIQUE INDEX IF NOT EXISTS stripe_events_invoice_paid_dedup
  ON public.stripe_events (event_type, object_id)
  WHERE event_type = 'invoice.paid' AND status = 'processed';

ALTER TABLE public.stripe_events ENABLE ROW LEVEL SECURITY;
-- No user-facing policies — service_role only, bypasses RLS automatically


-- ── Decommission old monthly reset path ───────────────────────────────────
--
-- IMPORTANT: Run the pg_cron unschedule command FIRST, verify it is gone,
-- then run this migration. Running the migration while the cron job is still
-- active will cause the cron job to error on next fire (function not found).
--
-- Step 1 (run manually before this migration if you had a cron job):
--   SELECT cron.unschedule('reset-monthly-credits');
-- Step 2 (verify):
--   SELECT * FROM cron.job WHERE command LIKE '%reset_monthly%';
--   -- Must return 0 rows.
-- Step 3: run this migration.
--
-- Rationale: Stripe invoice.paid is now the sole credit-grant mechanism for paid
-- plans. Free plan never resets. The cron-based reset would compete with Stripe
-- billing and could cause double-crediting or state divergence.

DROP FUNCTION IF EXISTS private.reset_monthly_credits();
