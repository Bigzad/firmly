'use client'

import { useState, useCallback } from 'react'
import type { GenerateFormData, ClaudeOutputPayload, VariantResult, GenerateApiResponse } from '@/lib/types'
import { ANONYMOUS_GENERATION_LIMIT, ANONYMOUS_STORAGE_KEY } from '@/lib/constants'

interface GenerateState {
  loading: boolean
  results: ClaudeOutputPayload | null
  generationId: string | null
  error: string | null
  isFallback: boolean
}

export function useGenerateReplies() {
  const [state, setState] = useState<GenerateState>({
    loading: false,
    results: null,
    generationId: null,
    error: null,
    isFallback: false,
  })

  const trackEvent = useCallback(async (eventName: string, properties?: Record<string, unknown>) => {
    try {
      await fetch('/api/track-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_name: eventName, properties }),
      })
    } catch {
      // silently fail
    }
  }, [])

  const generate = useCallback(async (formData: GenerateFormData): Promise<boolean> => {
    if (!formData.client_message.trim()) return false

    setState(prev => ({ ...prev, loading: true, error: null, results: null, generationId: null, isFallback: false }))
    trackEvent('generation_requested', { goal: formData.goal, tone: formData.tone })

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      const json = await res.json() as GenerateApiResponse & { generationId?: string }

      if (res.status === 402) {
        setState(prev => ({ ...prev, loading: false, error: 'NO_CREDITS' }))
        return false
      }

      if (res.status === 401) {
        setState(prev => ({ ...prev, loading: false, error: 'NOT_AUTH' }))
        return false
      }

      if (!res.ok || (json.status !== 'SUCCESS' && json.status !== 'FALLBACK')) {
        const reason = 'reason' in json ? json.reason : 'message' in json ? json.message : 'Something went wrong. Please try again.'
        setState(prev => ({ ...prev, loading: false, error: reason ?? 'Generation failed' }))
        return false
      }

      if (json.status === 'SUCCESS' || json.status === 'FALLBACK') {
        const successJson = json as { status: 'SUCCESS' | 'FALLBACK'; data: ClaudeOutputPayload; generationId: string }

        // Track anonymous usage
        if (typeof window !== 'undefined') {
          const count = parseInt(localStorage.getItem(ANONYMOUS_STORAGE_KEY) ?? '0', 10)
          localStorage.setItem(ANONYMOUS_STORAGE_KEY, String(count + 1))
        }

        setState({
          loading: false,
          results: successJson.data,
          generationId: successJson.generationId,
          error: null,
          isFallback: json.status === 'FALLBACK',
        })

        trackEvent('generation_completed', { generation_id: successJson.generationId, is_fallback: json.status === 'FALLBACK' })
        return true
      }

      setState(prev => ({ ...prev, loading: false, error: 'Unexpected response from server.' }))
      return false
    } catch {
      setState(prev => ({ ...prev, loading: false, error: 'Network error. Please check your connection.' }))
      return false
    }
  }, [trackEvent])

  const regenerateVariant = useCallback(async (
    variantIndex: number,
    variantId: string,
    instruction: string,
    formData: GenerateFormData,
  ): Promise<VariantResult | null> => {
    if (!state.results) return null

    const original = state.results.variants[variantIndex]
    if (!original) return null

    trackEvent('regeneration_requested', { instruction, tone_variant: original.tone_variant })

    try {
      const res = await fetch('/api/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variant_id: variantId,
          instruction,
          original_response_text: original.response_text,
          original_strategy_summary: original.strategy_summary,
          goal: formData.goal,
          tone: formData.tone,
          profession: formData.profession,
          client_message: formData.client_message,
          fact_toggles: formData.fact_toggles,
        }),
      })

      const json = await res.json()
      if (!res.ok) return null

      // ORIGINAL_PRESERVED: drift was too high even after retry — original kept, just signal warning
      if (json.status === 'ORIGINAL_PRESERVED') {
        return { drift_warning: true } as VariantResult & { drift_warning: boolean }
      }

      if (json.status !== 'SUCCESS') return null

      // Update results in place
      setState(prev => {
        if (!prev.results) return prev
        const newVariants = [...prev.results.variants]
        newVariants[variantIndex] = {
          ...newVariants[variantIndex],
          response_text: json.data.response_text,
          strategy_summary: json.data.strategy_summary,
          compliance_flags: json.data.compliance_flags,
        }
        return {
          ...prev,
          results: { ...prev.results, variants: newVariants },
        }
      })

      return { ...json.data, drift_warning: json.drift_warning ?? false }
    } catch {
      return null
    }
  }, [state.results, trackEvent])

  const getAnonymousCount = useCallback((): number => {
    if (typeof window === 'undefined') return 0
    return parseInt(localStorage.getItem(ANONYMOUS_STORAGE_KEY) ?? '0', 10)
  }, [])

  const isAnonymousLimitReached = useCallback((): boolean => {
    return getAnonymousCount() >= ANONYMOUS_GENERATION_LIMIT
  }, [getAnonymousCount])

  const reset = useCallback(() => {
    setState({ loading: false, results: null, generationId: null, error: null, isFallback: false })
  }, [])

  const restoreResults = useCallback((results: ClaudeOutputPayload, generationId: string, isFallback: boolean) => {
    setState({ loading: false, results, generationId, error: null, isFallback })
  }, [])

  return {
    ...state,
    generate,
    regenerateVariant,
    restoreResults,
    getAnonymousCount,
    isAnonymousLimitReached,
    reset,
    trackEvent,
  }
}
