import { createClient, SupabaseClient, Session } from '@supabase/supabase-js'

declare const __SUPABASE_URL__: string
declare const __SUPABASE_ANON_KEY__: string

const STORAGE_PREFIX = 'firmly_auth_'

// Synchronous in-memory cache backed by chrome.storage.local.
// Supabase storage adapter must be sync; we pre-populate from storage at init time.
const memCache: Record<string, string> = {}

const chromeStorageAdapter = {
  getItem: (key: string): string | null => memCache[key] ?? null,
  setItem: (key: string, value: string): void => {
    memCache[key] = value
    chrome.storage.local.set({ [`${STORAGE_PREFIX}${key}`]: value })
  },
  removeItem: (key: string): void => {
    delete memCache[key]
    chrome.storage.local.remove(`${STORAGE_PREFIX}${key}`)
  },
}

// Promise-based singleton: concurrent callers all await the same promise,
// preventing the race where two calls both pass the null check and create two clients.
let _supabasePromise: Promise<SupabaseClient> | null = null

export function getSupabase(): Promise<SupabaseClient> {
  if (!_supabasePromise) {
    _supabasePromise = (async () => {
      const all = await chrome.storage.local.get(null)
      for (const [k, v] of Object.entries(all)) {
        if (k.startsWith(STORAGE_PREFIX) && typeof v === 'string') {
          memCache[k.slice(STORAGE_PREFIX.length)] = v
        }
      }
      return createClient(__SUPABASE_URL__, __SUPABASE_ANON_KEY__, {
        auth: {
          storage: chromeStorageAdapter,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    })()
  }
  return _supabasePromise
}

// Returns a valid session or null. Validates with getUser() to catch revoked/corrupted tokens.
export async function getValidSession(): Promise<Session | null> {
  const sb = await getSupabase()
  const { data, error } = await sb.auth.getSession()
  if (error || !data.session) return null

  const { error: userError } = await sb.auth.getUser()
  if (userError) {
    await clearAuth()
    return null
  }

  return data.session
}

export async function signIn(email: string, password: string) {
  const sb = await getSupabase()
  return sb.auth.signInWithPassword({ email, password })
}

export async function clearAuth(): Promise<void> {
  const sb = await getSupabase()
  await sb.auth.signOut()

  const all = await chrome.storage.local.get(null)
  const keysToRemove = Object.keys(all).filter(k => k.startsWith(STORAGE_PREFIX))
  if (keysToRemove.length) await chrome.storage.local.remove(keysToRemove)
  Object.keys(memCache).forEach(k => delete memCache[k])

  // Reset singleton so next getSupabase() call gets a clean client
  _supabasePromise = null
}
