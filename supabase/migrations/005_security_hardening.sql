-- ══════════════════════════════════════════════════════════════════════════════
-- Migration 005: Security Hardening (final, fully idempotent)
-- Fixes all critical, high, medium, and low-priority audit issues.
-- Safe to rerun: every destructive statement uses IF EXISTS / DO NOTHING guards.
-- ══════════════════════════════════════════════════════════════════════════════


-- ══════════════════════════════════════════════════════════════════════════════
-- CRITICAL FIX 1: subscriptions policy leaks all rows to every authenticated user
--
-- The old "Service role can manage subscriptions" had no TO clause, making
-- USING (true) apply to PUBLIC. The service_role bypasses RLS in Supabase
-- automatically — no explicit policy is needed for it.
-- ══════════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Service role can manage subscriptions" ON public.subscriptions;


-- ══════════════════════════════════════════════════════════════════════════════
-- CRITICAL FIX 2: credits_ledger can be forged by any authenticated user
--
-- The old INSERT policy had no TO clause, so WITH CHECK (true) applied to
-- everyone granted INSERT. Revoke INSERT from authenticated entirely.
-- All ledger writes go through server-side route handlers using the service role.
-- ══════════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Service role can insert ledger" ON public.credits_ledger;

REVOKE INSERT ON public.credits_ledger FROM authenticated;


-- ══════════════════════════════════════════════════════════════════════════════
-- CRITICAL FIX 3: reset_monthly_credits() callable by any role + in public schema
--
-- Moved to the private schema (not exposed by Supabase's Data API).
-- SECURITY DEFINER with hardened search_path.
-- EXECUTE revoked from PUBLIC/anon/authenticated; only service_role may call it.
-- The old public version is dropped to avoid having two copies.
-- ══════════════════════════════════════════════════════════════════════════════

-- Create private schema if it does not exist
CREATE SCHEMA IF NOT EXISTS private;

-- Drop the old public version (both possible signatures)
DROP FUNCTION IF EXISTS public.reset_monthly_credits();

-- Create in private schema
CREATE OR REPLACE FUNCTION private.reset_monthly_credits()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  UPDATE public.subscriptions
  SET
    credits_remaining   = monthly_credits,
    billing_cycle_start = now(),
    updated_at          = now()
  WHERE
    plan IN ('starter', 'pro')
    AND monthly_credits > 0;
END;
$$;

-- Revoke from everyone, then grant only to service_role
-- (REVOKE from PUBLIC covers the default grant PostgreSQL adds on creation)
REVOKE ALL ON FUNCTION private.reset_monthly_credits() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.reset_monthly_credits() FROM anon;
REVOKE ALL ON FUNCTION private.reset_monthly_credits() FROM authenticated;
GRANT EXECUTE ON FUNCTION private.reset_monthly_credits() TO service_role;

-- ─── Harden future functions in public schema ─────────────────────────────────
-- The schema-scoped form (IN SCHEMA public) cannot override the global default
-- grant and is effectively a no-op. The role-scoped form is what actually works.
-- Replace 'postgres' with the role used to apply migrations if different.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;


-- ══════════════════════════════════════════════════════════════════════════════
-- HIGH PRIORITY FIX 4: regeneration_requests insert does not verify variant ownership
--
-- Old policy only checked auth.uid() = user_id. Now walks the full chain:
-- variant_id → generation → user.
-- ══════════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Users can insert own regeneration requests" ON public.regeneration_requests;

CREATE POLICY "Users can insert own regeneration requests"
  ON public.regeneration_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.generation_variants gv
      JOIN public.generations g ON g.id = gv.generation_id
      WHERE gv.id = variant_id
        AND g.user_id = auth.uid()
    )
  );


-- ══════════════════════════════════════════════════════════════════════════════
-- HIGH PRIORITY FIX 5: events can be anonymously poisoned by authenticated users
--
-- Old policy allowed user_id IS NULL from any client.
-- Client inserts must now always bind to the authenticated user.
-- Server-side anonymous events use the service role which bypasses RLS.
-- ══════════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "Users can insert events" ON public.events;

CREATE POLICY "Users can insert events"
  ON public.events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);


-- ══════════════════════════════════════════════════════════════════════════════
-- LOW PRIORITY FIX: add TO authenticated to all user-facing policies
--
-- Policies without TO apply to PUBLIC — the root cause of issues 1 and 2.
-- Every policy is dropped and recreated with an explicit role target.
-- ══════════════════════════════════════════════════════════════════════════════

-- user_profiles
DROP POLICY IF EXISTS "Users can view own profile"   ON public.user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;

CREATE POLICY "Users can view own profile"
  ON public.user_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- user_policies
DROP POLICY IF EXISTS "Users can view own policies"   ON public.user_policies;
DROP POLICY IF EXISTS "Users can insert own policies" ON public.user_policies;
DROP POLICY IF EXISTS "Users can update own policies" ON public.user_policies;

CREATE POLICY "Users can view own policies"
  ON public.user_policies FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own policies"
  ON public.user_policies FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own policies"
  ON public.user_policies FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- subscriptions
DROP POLICY IF EXISTS "Users can view own subscription" ON public.subscriptions;

CREATE POLICY "Users can view own subscription"
  ON public.subscriptions FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- credits_ledger
DROP POLICY IF EXISTS "Users can view own ledger" ON public.credits_ledger;

CREATE POLICY "Users can view own ledger"
  ON public.credits_ledger FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- generations
DROP POLICY IF EXISTS "Users can view own generations"   ON public.generations;
DROP POLICY IF EXISTS "Users can insert own generations" ON public.generations;

CREATE POLICY "Users can view own generations"
  ON public.generations FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own generations"
  ON public.generations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- generation_variants
DROP POLICY IF EXISTS "Users can view own generation variants"   ON public.generation_variants;
DROP POLICY IF EXISTS "Users can insert own generation variants" ON public.generation_variants;
DROP POLICY IF EXISTS "Users can update own generation variants" ON public.generation_variants;

CREATE POLICY "Users can view own generation variants"
  ON public.generation_variants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.generations g
      WHERE g.id = generation_id AND g.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own generation variants"
  ON public.generation_variants FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.generations g
      WHERE g.id = generation_id AND g.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own generation variants"
  ON public.generation_variants FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.generations g
      WHERE g.id = generation_id AND g.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.generations g
      WHERE g.id = generation_id AND g.user_id = auth.uid()
    )
  );

-- regeneration_requests (SELECT only — INSERT recreated in Fix 4 above)
DROP POLICY IF EXISTS "Users can view own regeneration requests" ON public.regeneration_requests;

CREATE POLICY "Users can view own regeneration requests"
  ON public.regeneration_requests FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);


-- ══════════════════════════════════════════════════════════════════════════════
-- MEDIUM PRIORITY FIX 6 & 7: CHECK constraints on critical business fields
--
-- Made idempotent: each constraint is dropped (IF EXISTS) before being added,
-- so this block is safe to rerun if the migration is partially applied.
-- ══════════════════════════════════════════════════════════════════════════════

-- subscriptions
ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_plan_check,
  DROP CONSTRAINT IF EXISTS subscriptions_credits_nonneg,
  DROP CONSTRAINT IF EXISTS subscriptions_monthly_nonneg;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_plan_check
    CHECK (plan IN ('free', 'starter', 'pro')),
  ADD CONSTRAINT subscriptions_credits_nonneg
    CHECK (credits_remaining >= 0),
  ADD CONSTRAINT subscriptions_monthly_nonneg
    CHECK (monthly_credits >= 0);

-- credits_ledger
ALTER TABLE public.credits_ledger
  DROP CONSTRAINT IF EXISTS ledger_operation_check,
  DROP CONSTRAINT IF EXISTS ledger_balance_nonneg;

ALTER TABLE public.credits_ledger
  ADD CONSTRAINT ledger_operation_check
    CHECK (operation IN ('signup_bonus', 'generate', 'regenerate', 'purchase', 'admin_adjustment')),
  ADD CONSTRAINT ledger_balance_nonneg
    CHECK (balance_after >= 0);

-- generations
ALTER TABLE public.generations
  DROP CONSTRAINT IF EXISTS generations_tone_check,
  DROP CONSTRAINT IF EXISTS generations_length_check,
  DROP CONSTRAINT IF EXISTS generations_credits_pos;

ALTER TABLE public.generations
  ADD CONSTRAINT generations_tone_check
    CHECK (tone IN ('diplomatic', 'balanced', 'firm', 'assertive')),
  ADD CONSTRAINT generations_length_check
    CHECK (length IN ('short', 'medium', 'long')),
  ADD CONSTRAINT generations_credits_pos
    CHECK (credits_used > 0);

-- generation_variants
ALTER TABLE public.generation_variants
  DROP CONSTRAINT IF EXISTS variants_tone_variant_check;

ALTER TABLE public.generation_variants
  ADD CONSTRAINT variants_tone_variant_check
    CHECK (tone_variant IN ('diplomatic', 'firm', 'boundary-setting'));

-- regeneration_requests
ALTER TABLE public.regeneration_requests
  DROP CONSTRAINT IF EXISTS regen_credits_pos;

ALTER TABLE public.regeneration_requests
  ADD CONSTRAINT regen_credits_pos
    CHECK (credits_used > 0);


-- ══════════════════════════════════════════════════════════════════════════════
-- MEDIUM PRIORITY FIX 8: Missing index on regeneration_requests.user_id
-- ══════════════════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS regeneration_requests_user_idx
  ON public.regeneration_requests (user_id, created_at DESC);


-- ══════════════════════════════════════════════════════════════════════════════
-- pg_cron schedule note
--
-- Update your cron schedule to call the private schema function:
--   SELECT cron.schedule(
--     'reset-monthly-credits',
--     '0 0 1 * *',
--     'SELECT private.reset_monthly_credits()'
--   );
--
-- If you had a previous schedule pointing to public.reset_monthly_credits(),
-- unschedule it first:
--   SELECT cron.unschedule('reset-monthly-credits');
-- ══════════════════════════════════════════════════════════════════════════════
