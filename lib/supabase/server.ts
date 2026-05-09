import { createServerClient } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

// Accepts both cookie-based SSR (web app) and Bearer token (Chrome extension).
// Returns an object shaped like a Supabase client's auth.getUser() — not a full client.
// Usage: const auth = createAuthClient(request); const { data: { user } } = await auth.getUser()
export function createAuthClient(request: Request) {
  const authHeader = request.headers.get('Authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7)
    const serviceClient = createServiceClient()
    return {
      getUser: () => serviceClient.auth.getUser(token),
    }
  }
  // Cookie path: return a lazy wrapper so callers don't need to await createClient() separately
  return {
    getUser: async () => {
      const supabase = await createClient()
      return supabase.auth.getUser()
    },
  }
}

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            )
          } catch {
            // Server Component — cookies can only be set in middleware or route handlers
          }
        },
      },
    },
  )
}

// Service client uses the bare supabase-js client — no cookie handling.
// createServerClient from @supabase/ssr picks up the user's session cookie and
// sends their JWT as the Authorization header, overriding the service role key.
// This causes RPC calls to run as `authenticated` instead of `service_role`.
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  )
}
