-- Contact form submissions
CREATE TABLE IF NOT EXISTS public.contact_submissions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  email       text NOT NULL,
  subject     text NOT NULL,
  message     text NOT NULL,
  user_id     uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Only service role can read/write — no user-facing RLS needed
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;

-- No public policy: only service_role (used by the API route) can insert/select
