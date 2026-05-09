'use client'

import { useState, useEffect, useCallback } from 'react'
import type { CreditInfo } from '@/lib/types'

export function useCredits() {
  const [credits, setCredits] = useState<CreditInfo | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchCredits = useCallback(async () => {
    try {
      const res = await fetch('/api/credits')
      if (res.ok) {
        const data = await res.json()
        setCredits(data)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchCredits() }, [fetchCredits])

  const optimisticDecrement = useCallback(() => {
    setCredits(prev => prev ? { ...prev, credits: Math.max(0, prev.credits - 1) } : prev)
  }, [])

  return { credits, loading, refetch: fetchCredits, optimisticDecrement }
}
