-- ══════════════════════════════════════════════════════════════════════════════
-- Migration 007: Security Consistency
--
-- Fixes:
--   1. handle_new_user() — add SET search_path = '', restore signup ledger row
--   2. subscriptions table defaults — align with trigger values
--   3. stripe_events — convert manual one-off policy to migration-backed
--   4. Explicit REVOKE/GRANT — remove reliance on Supabase default grants
--
-- Safe to rerun: all destructive statements use IF EXISTS / idempotent patterns.
-- ══════════════════════════════════════════════════════════════════════════════


-- ── 1. Harden handle_new_user() ───────────────────────────────────────────────
--
-- Migration 002 rewrote this function and dropped two critical things:
--   a) SECURITY DEFINER SET search_path = '' — prevents search_path injection
--   b) credits_ledger signup_bonus INSERT — left new users with unexplained credits
--
-- This rewrite restores both. All object references are schema-qualified,
-- which is mandatory when search_path = '' (no implicit public. fallback).

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.user_profiles (id, primary_gig, preferred_tone, preferred_length)
  VALUES (new.id, 'designer', 'balanced', 'medium')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_policies (id)
  VALUES (new.id)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.subscriptions (id, plan, credits_remaining, monthly_credits, billing_cycle_start)
  VALUES (new.id, 'free', 5, 5, now())
  ON CONFLICT (id) DO NOTHING;

  -- Restore signup ledger row dropped by migration 002.
  -- Runs under SECURITY DEFINER (owner privileges) — not subject to the
  -- REVOKE INSERT FROM authenticated applied in migration 005.
  -- external_reference_id = user UUID makes this idempotent via credits_ledger_op_ref_uidx.
  INSERT INTO public.credits_ledger (user_id, delta, operation, external_reference_id, balance_after)
  VALUES (new.id, 5, 'signup_bonus', new.id::text, 5)
  ON CONFLICT DO NOTHING;

  RETURN new;
END;
$$;


-- ── 2. Fix subscriptions table defaults ───────────────────────────────────────
--
-- Migration 001 set credits_remaining DEFAULT 10.
-- Migration 002 changed the trigger to insert 5 but never updated the column default.
-- If the trigger ever fails silently, a fallback-inserted row would get 10 credits.
-- Align defaults with the canonical free-plan values (5/5).

ALTER TABLE public.subscriptions
  ALTER COLUMN credits_remaining SET DEFAULT 5,
  ALTER COLUMN monthly_credits   SET DEFAULT 5;


-- ── 3. stripe_events — migration-backed policy ────────────────────────────────
--
-- The DENY policy was applied manually after migration 006. Codify it here
-- so it survives any future db reset / migration replay.

DROP POLICY IF EXISTS "No user access to stripe_events" ON public.stripe_events;

CREATE POLICY "No user access to stripe_events"
  ON public.stripe_events FOR ALL
  TO authenticated
  USING (false);


-- ── 4. Explicit grants — remove reliance on Supabase default grants ───────────
--
-- Supabase grants ALL to anon and authenticated on every public table by default.
-- RLS is the primary guard, but table-level grants are a second layer.
-- We make them explicit here so the access model is readable and not implicit.
--
-- Principle:
--   anon        — no direct table access (all app queries go through authenticated routes)
--   authenticated — only what RLS policies already permit
--   service_role — bypasses RLS; no explicit grant needed (Supabase default covers it)


-- subscriptions
-- authenticated: SELECT only. All writes (stripe_customer_id, credits_remaining,
-- billing fields) go through service-role route handlers after route fixes in 007.
REVOKE INSERT, UPDATE, DELETE ON public.subscriptions FROM anon;
REVOKE SELECT                  ON public.subscriptions FROM anon;
REVOKE INSERT, UPDATE, DELETE  ON public.subscriptions FROM authenticated;
-- SELECT remains for authenticated (RLS policy scopes it to own row)

-- credits_ledger
-- INSERT was already revoked from authenticated in migration 005. Idempotent here.
-- anon gets nothing.
REVOKE INSERT, UPDATE, DELETE ON public.credits_ledger FROM anon;
REVOKE SELECT                  ON public.credits_ledger FROM anon;
REVOKE INSERT, UPDATE, DELETE  ON public.credits_ledger FROM authenticated;
-- SELECT remains for authenticated (RLS policy scopes it to own rows)

-- stripe_events
-- No user access at any level. Belt-and-suspenders with the DENY policy above.
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.stripe_events FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.stripe_events FROM authenticated;

-- generations
-- authenticated: SELECT + INSERT (no UPDATE/DELETE — immutable after creation)
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.generations FROM anon;
REVOKE UPDATE, DELETE                  ON public.generations FROM authenticated;

-- generation_variants
-- authenticated: SELECT + INSERT + UPDATE (selected/copied flags), no DELETE
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.generation_variants FROM anon;
REVOKE DELETE                          ON public.generation_variants FROM authenticated;

-- regeneration_requests
-- authenticated: SELECT + INSERT, no UPDATE/DELETE
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.regeneration_requests FROM anon;
REVOKE UPDATE, DELETE                  ON public.regeneration_requests FROM authenticated;

-- events
-- authenticated: INSERT only (analytics write-only — no SELECT policy exists)
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.events FROM anon;
REVOKE SELECT, UPDATE, DELETE          ON public.events FROM authenticated;

-- user_profiles
-- authenticated: SELECT + INSERT + UPDATE (no DELETE — cascade handles it)
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.user_profiles FROM anon;
REVOKE DELETE                          ON public.user_profiles FROM authenticated;

-- user_policies
-- authenticated: SELECT + INSERT + UPDATE (no DELETE — cascade handles it)
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.user_policies FROM anon;
REVOKE DELETE                          ON public.user_policies FROM authenticated;


-- ── 5. Atomic credit deduction function ──────────────────────────────────────
--
-- Supabase JS .update() takes literal values — it cannot reference the current
-- column value (credits_remaining - 1). A SQL function is the only way to do
-- this atomically: one round-trip, no TOCTOU window.
--
-- Returns the new credits_remaining after deduction.
-- Returns NULL if credits_remaining = 0 (no row matched the WHERE clause).
-- Caller must treat NULL as a 402 — credits exhausted.

CREATE OR REPLACE FUNCTION public.deduct_credit(p_user_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER SET search_path = ''
AS $$
  UPDATE public.subscriptions
  SET    credits_remaining = credits_remaining - 1,
         updated_at        = now()
  WHERE  id                = p_user_id
    AND  credits_remaining > 0
  RETURNING credits_remaining;
$$;

-- Callable by service_role only. Route handlers use createServiceClient().
REVOKE ALL     ON FUNCTION public.deduct_credit(uuid) FROM PUBLIC;
REVOKE ALL     ON FUNCTION public.deduct_credit(uuid) FROM anon;
REVOKE ALL     ON FUNCTION public.deduct_credit(uuid) FROM authenticated;
GRANT  EXECUTE ON FUNCTION public.deduct_credit(uuid) TO service_role;
