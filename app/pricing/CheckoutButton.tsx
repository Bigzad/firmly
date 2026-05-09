'use client'

import { useState } from 'react'
import Link from 'next/link'

interface CheckoutButtonProps {
  planId: string
  userId?: string
  currentPlan?: string | null
}

export function CheckoutButton({ planId, userId, currentPlan }: CheckoutButtonProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!userId) {
    return (
      <Link
        href="/sign-in"
        className="block w-full py-2.5 rounded-[var(--radius)] bg-[var(--accent)] text-white text-sm font-medium text-center hover:bg-[var(--accent-hover)] transition-colors"
        style={{ boxShadow: 'var(--shadow-md)' }}
      >
        Sign in to subscribe
      </Link>
    )
  }

  const PLAN_RANK: Record<string, number> = { free: 0, starter: 1, pro: 2 }
  const isUpgrade = currentPlan && PLAN_RANK[planId] > (PLAN_RANK[currentPlan] ?? 0)
  const hasActivePaidPlan = currentPlan && currentPlan !== 'free'

  // Upgrade path — user is on a lower paid plan
  if (isUpgrade && hasActivePaidPlan) {
    const handleUpgrade = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch('/api/upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan: planId }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data.error ?? 'Something went wrong')
          return
        }
        window.location.href = `/app?subscribed=${planId}`
      } catch {
        setError('Network error — please try again')
      } finally {
        setLoading(false)
      }
    }

    return (
      <div className="space-y-2">
        <button
          onClick={handleUpgrade}
          disabled={loading}
          className="w-full py-2.5 rounded-[var(--radius)] bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          style={{ boxShadow: 'var(--shadow-md)' }}
        >
          {loading ? 'Upgrading…' : 'Upgrade to Pro'}
        </button>
        {error && <p className="text-xs text-[var(--danger)] text-center">{error}</p>}
      </div>
    )
  }

  // Manage portal — already on this or higher plan
  if (hasActivePaidPlan) {
    return <ManageButton />
  }

  // Fresh checkout — no paid plan yet
  const handleSubscribe = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planId }),
      })
      const data = await res.json()
      if (res.status === 409) {
        const portalRes = await fetch('/api/portal', { method: 'POST' })
        const portalData = await portalRes.json()
        if (portalData.url) window.location.href = portalData.url
        return
      }
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
        return
      }
      if (data.url) window.location.href = data.url
    } catch {
      setError('Network error — please try again')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      <button
        onClick={handleSubscribe}
        disabled={loading}
        className="w-full py-2.5 rounded-[var(--radius)] bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        style={{ boxShadow: 'var(--shadow-md)' }}
      >
        {loading ? 'Redirecting…' : 'Subscribe'}
      </button>
      {error && <p className="text-xs text-[var(--danger)] text-center">{error}</p>}
    </div>
  )
}

function ManageButton() {
  const [loading, setLoading] = useState(false)

  const handleManage = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/portal', { method: 'POST' })
      const data = await res.json()
      if (data.url) window.location.href = data.url
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleManage}
      disabled={loading}
      className="w-full py-2.5 rounded-[var(--radius)] border border-[var(--border)] text-[var(--text-secondary)] text-sm font-medium hover:border-[var(--border-strong)] transition-colors disabled:opacity-60"
    >
      {loading ? 'Loading…' : 'Manage subscription'}
    </button>
  )
}
