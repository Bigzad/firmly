'use client'

import { useState, useEffect, useCallback } from 'react'
import type { UserProfile, UserPolicy } from '@/lib/types'

interface ProfileData {
  profile: UserProfile | null
  policy: UserPolicy | null
}

export function useProfile() {
  const [data, setData] = useState<ProfileData>({ profile: null, policy: null })
  const [loading, setLoading] = useState(true)

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/profile')
      if (res.ok) {
        const json = await res.json()
        setData(json.data ?? { profile: null, policy: null })
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchProfile() }, [fetchProfile])

  const updateProfile = useCallback(async (updates: { profile?: Partial<UserProfile>; policy?: Partial<UserPolicy> }) => {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
    if (res.ok) await fetchProfile()
    return res.ok
  }, [fetchProfile])

  return { ...data, loading, refetch: fetchProfile, updateProfile }
}
