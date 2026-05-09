-- Add dedicated columns for the derived micro-style profile.
-- Separating this from adaptive_behavior avoids full-blob rewrites on reads
-- and provides a clear timestamp for staleness checks.

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS micro_style_profile   JSONB,
  ADD COLUMN IF NOT EXISTS micro_style_updated_at TIMESTAMPTZ;
