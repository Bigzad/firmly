import { useCallback, useEffect, useState } from 'react'
import { fetchCredits } from '../../lib/api'
import { getCachedCredits, setCachedCredits } from '../../lib/storage'

export function useCredits(authenticated: boolean) {
  const [credits, setCredits] = useState<number | null>(null)
  const [plan, setPlan] = useState<string>('free')

  const refresh = useCallback(async () => {
    const cached = await getCachedCredits()
    if (cached) {
      setCredits(cached.balance)
      setPlan(cached.plan)
      return
    }
    const data = await fetchCredits()
    if (data) {
      setCredits(data.credits)
      setPlan(data.plan)
      await setCachedCredits(data.credits, data.plan)
    }
  }, [])

  useEffect(() => {
    if (authenticated) refresh()
  }, [authenticated, refresh])

  return { credits, plan, refresh }
}
