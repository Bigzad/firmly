import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function POST(request: Request): Promise<Response> {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return new Response(null, { status: 204 })
  }

  const event_name = typeof body.event_name === 'string' ? body.event_name : null
  if (!event_name) return new Response(null, { status: 204 })

  try {
    // Resolve user identity opportunistically via cookie client; the actual insert
    // runs through service_role since Round 1 revoked anon/authenticated insert on events.
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const serviceSupabase = createServiceClient()

    await serviceSupabase.from('events').insert({
      user_id: user?.id ?? null,
      event_name,
      properties: body.properties ?? {},
    })
  } catch {
    // Silently fail — never block on tracking
  }

  return new Response(null, { status: 204 })
}
