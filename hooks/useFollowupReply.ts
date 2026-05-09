'use client'

import { useState, useCallback } from 'react'
import type { ToneVariant, FollowupFormData, FollowupApiResponse, FollowupSuccessResponse } from '@/lib/types'

export interface FollowupEntry {
  data: FollowupSuccessResponse['data']
  toneVariant: ToneVariant
  generationId: string
}

export function useFollowupReply() {
  const [loading, setLoading] = useState(false)
  const [entries, setEntries] = useState<FollowupEntry[]>([])
  const [error, setError] = useState<string | null>(null)

  const generateFollowup = useCallback(async (data: FollowupFormData): Promise<void> => {
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      const json = await res.json() as FollowupApiResponse

      if (res.status === 402) {
        setError('NO_CREDITS')
        return
      }

      if (!res.ok || (json.status !== 'SUCCESS' && json.status !== 'FALLBACK')) {
        const reason = 'reason' in json ? json.reason : 'message' in json ? json.message : 'Something went wrong. Please try again.'
        setError(reason ?? 'Failed to generate follow-up')
        return
      }

      const successJson = json as FollowupSuccessResponse
      setEntries(prev => [...prev, {
        data: successJson.data,
        toneVariant: data.selected_tone_variant,
        generationId: successJson.generationId,
      }])
    } catch {
      setError('Network error. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }, [])

  const reset = useCallback(() => {
    setEntries([])
    setError(null)
  }, [])

  const restoreEntries = useCallback((saved: FollowupEntry[]) => {
    setEntries(saved)
  }, [])

  return { generateFollowup, loading, entries, error, reset, restoreEntries }
}
