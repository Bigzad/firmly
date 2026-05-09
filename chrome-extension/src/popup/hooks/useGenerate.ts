import { useState } from 'react'
import { generateReplies, GenerateBody, GenerateResponse, AuthError, CreditError, RateLimitError } from '../../lib/api'
import { invalidateCreditCache } from '../../lib/storage'

type Variant = GenerateResponse['data']['variants'][number]

interface GenerateState {
  variants: Variant[] | null
  generationId: string | null
  loading: boolean
  error: string | null
}

export function useGenerate() {
  const [state, setState] = useState<GenerateState>({
    variants: null,
    generationId: null,
    loading: false,
    error: null,
  })

  async function generate(body: GenerateBody): Promise<boolean> {
    setState(s => ({ ...s, loading: true, error: null }))
    try {
      const res = await generateReplies(body)
      await invalidateCreditCache()
      setState({
        variants: res.data.variants,
        generationId: res.generationId,
        loading: false,
        error: null,
      })
      return true
    } catch (e) {
      let msg = 'Something went wrong. Please try again.'
      if (e instanceof AuthError) msg = 'Session expired. Please sign in again.'
      else if (e instanceof CreditError) msg = 'No credits remaining. Upgrade to continue.'
      else if (e instanceof RateLimitError) msg = 'Too many requests. Try again in a moment.'
      else if (e instanceof Error) msg = e.message
      setState(s => ({ ...s, loading: false, error: msg }))
      return false
    }
  }

  function reset() {
    setState({ variants: null, generationId: null, loading: false, error: null })
  }

  return { ...state, generate, reset }
}
