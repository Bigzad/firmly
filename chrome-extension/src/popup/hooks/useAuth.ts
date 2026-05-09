import { useEffect, useState } from 'react'
import { Session } from '@supabase/supabase-js'
import { getSupabase, getValidSession, clearAuth } from '../../lib/auth'

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    getValidSession().then(s => {
      if (mounted) {
        setSession(s)
        setLoading(false)
      }
    })

    // Subscribe to auth state changes (sign-in / sign-out)
    let unsub: (() => void) | undefined
    getSupabase().then(sb => {
      const { data } = sb.auth.onAuthStateChange((_event, s) => {
        if (mounted) setSession(s)
      })
      unsub = data.subscription.unsubscribe
    })

    return () => {
      mounted = false
      unsub?.()
    }
  }, [])

  return { session, loading, signOut: clearAuth }
}
