-- Migration 002: Pro features — Your Voice, Smart Adaptation, subscription model

-- Add style_rules and adaptive_behavior to user_profiles
ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS style_rules jsonb DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS adaptive_behavior jsonb DEFAULT '{}';

-- Add subscription billing tracking to subscriptions
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS billing_cycle_start timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS monthly_credits int DEFAULT 0;

-- Update monthly_credits to match plan defaults for existing rows
UPDATE subscriptions SET monthly_credits = 5   WHERE plan = 'free'    AND monthly_credits = 0;
UPDATE subscriptions SET monthly_credits = 40  WHERE plan = 'starter' AND monthly_credits = 0;
UPDATE subscriptions SET monthly_credits = 150 WHERE plan = 'pro'     AND monthly_credits = 0;

-- Update free plan credit allocation from 10 to 5 for new signups
-- (update the trigger function that provisions users)
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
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

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Monthly credit reset function (call via Supabase cron or Edge Function scheduler)
-- Set up in Supabase dashboard: Database > Functions, then schedule with pg_cron:
-- SELECT cron.schedule('reset-monthly-credits', '0 0 1 * *', 'SELECT reset_monthly_credits()');
CREATE OR REPLACE FUNCTION reset_monthly_credits()
RETURNS void AS $$
BEGIN
  UPDATE subscriptions
  SET
    credits_remaining = monthly_credits,
    billing_cycle_start = now(),
    updated_at = now()
  WHERE
    plan IN ('starter', 'pro')
    AND monthly_credits > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
