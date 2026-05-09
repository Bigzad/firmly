import { createClient, createServiceClient } from '@/lib/supabase/server'

interface ContactPayload {
  name: string
  email: string
  subject: string
  message: string
}

export async function POST(request: Request): Promise<Response> {
  let body: ContactPayload
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const { name, email, subject, message } = body

  if (!name?.trim()) return Response.json({ error: 'Name is required' }, { status: 400 })
  if (!email?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: 'A valid email address is required' }, { status: 400 })
  }
  if (!subject?.trim()) return Response.json({ error: 'Subject is required' }, { status: 400 })
  if (!message?.trim() || message.trim().length < 10) {
    return Response.json({ error: 'Message must be at least 10 characters' }, { status: 400 })
  }
  if (message.length > 5000) {
    return Response.json({ error: 'Message must be under 5000 characters' }, { status: 400 })
  }

  // Resolve user identity opportunistically via the cookie-bound client (this is what
  // attaches user_id to the row when the submitter is logged in). The actual insert
  // runs through service_role because Round 1 revoked anon/authenticated INSERT on
  // contact_submissions — this route handles all server-side validation above.
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const serviceSupabase = createServiceClient()

  const { error } = await serviceSupabase.from('contact_submissions').insert({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    subject: subject.trim(),
    message: message.trim(),
    user_id: user?.id ?? null,
  })

  if (error) {
    console.error('[contact] insert error:', error.message)
    return Response.json({ error: 'Failed to submit your message. Please try again.' }, { status: 500 })
  }

  return Response.json({ ok: true })
}
