-- user_usage_state: per-user sliding-window rate limit state
-- Intentionally separate from subscriptions (which is financial state).
CREATE TABLE IF NOT EXISTS public.user_usage_state (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  window_start timestamptz NOT NULL DEFAULT now(),
  window_count int NOT NULL DEFAULT 0
);

-- No user-visible RLS policies — service role bypasses RLS.
ALTER TABLE public.user_usage_state ENABLE ROW LEVEL SECURITY;

-- Atomic sliding-window rate limit check-and-increment.
-- Returns TRUE if the request is allowed, FALSE if blocked.
-- A single upsert avoids the read-then-write race condition.
CREATE OR REPLACE FUNCTION public.check_and_increment_rate_limit(
  p_user_id   uuid,
  p_window_ms int DEFAULT 60000,
  p_max_count int DEFAULT 10
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now   timestamptz := now();
  v_count int;
BEGIN
  INSERT INTO public.user_usage_state (user_id, window_start, window_count)
  VALUES (p_user_id, v_now, 1)
  ON CONFLICT (user_id) DO UPDATE
    SET
      window_start = CASE
        WHEN (v_now - user_usage_state.window_start) >
             (p_window_ms * interval '1 millisecond')
        THEN v_now
        ELSE user_usage_state.window_start
      END,
      window_count = CASE
        WHEN (v_now - user_usage_state.window_start) >
             (p_window_ms * interval '1 millisecond')
        THEN 1
        ELSE user_usage_state.window_count + 1
      END
  RETURNING window_count INTO v_count;

  RETURN v_count <= p_max_count;
END;
$$;

-- Pin search_path to prevent search_path hijacking via schema squatting.
-- Required for all SECURITY DEFINER functions.
ALTER FUNCTION public.check_and_increment_rate_limit(uuid, int, int)
  SET search_path = public, pg_temp;
