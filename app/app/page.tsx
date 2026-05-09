'use client'

import { useState, useEffect, useCallback, useRef, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useGenerateReplies } from '@/hooks/useGenerateReplies'
import { useFollowupReply } from '@/hooks/useFollowupReply'
import { useCredits } from '@/hooks/useCredits'
import { detectSmartDefaults } from '@/lib/smart-defaults'
import { Nav } from '@/components/Nav'
import { ClientMessageInput } from '@/components/generator/ClientMessageInput'
import { GoalSelector } from '@/components/generator/GoalSelector'
import { ToneChips } from '@/components/generator/ToneChips'
import { FactTogglesSection } from '@/components/generator/FactToggles'
import { GenerateButton } from '@/components/generator/GenerateButton'
import { ResultsSection } from '@/components/results/ResultsSection'
import type { GenerateFormData, GoalId, Tone, Length, FactToggles, FollowupFormData, ClaudeOutputPayload } from '@/lib/types'
import { GOALS } from '@/lib/constants'

const DEFAULT_TOGGLES: FactToggles = {
  outside_scope: false,
  revisions_used: false,
  payment_overdue: false,
  timeline_affected: false,
  keep_relationship: false,
  repeat_offender: false,
}

const STORAGE_KEY = 'firmly_last_gen'

interface PersistedGen {
  results: ClaudeOutputPayload
  generationId: string
  isFallback: boolean
  clientMessage: string
  goal: GoalId
  tone: Tone
  factToggles: FactToggles
}

function AppPageInner() {
  const { credits, loading: creditsLoading, optimisticDecrement } = useCredits()
  const { loading, results, generationId, error, isFallback, generate, regenerateVariant, restoreResults, reset, trackEvent } = useGenerateReplies()
  const { loading: followupLoading, entries: followupEntries, error: followupError, generateFollowup, reset: resetFollowup, restoreEntries } = useFollowupReply()
  const [followupRestoring, setFollowupRestoring] = useState(false)
  const searchParams = useSearchParams()
  const router = useRouter()
  const subscribedPlan = searchParams.get('subscribed')
  const [bannerDismissed, setBannerDismissed] = useState(false)

  // Strip the ?subscribed param from URL after first render so it doesn't reappear on refresh
  useEffect(() => {
    if (subscribedPlan) {
      router.replace('/app', { scroll: false })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [clientMessage, setClientMessage] = useState('')
  const [goal, setGoal] = useState<GoalId | null>(null)
  const [tone, setTone] = useState<Tone>('firm')
  const [length] = useState<Length>('medium')
  const [factToggles, setFactToggles] = useState<FactToggles>(DEFAULT_TOGGLES)
  const [detectedContext, setDetectedContext] = useState<string | null>(null)
  const [isAuthenticated] = useState(true) // resolved by middleware
  const [restoredGen, setRestoredGen] = useState<PersistedGen | null>(null)
  const [formCollapsed, setFormCollapsed] = useState(false)
  const [usageCount, setUsageCount] = useState(0)
  const [isReturnUser, setIsReturnUser] = useState(false)
  const [timeSavedShown, setTimeSavedShown] = useState(false)

  // Restore last generation from localStorage on mount + read usage state
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const saved: PersistedGen = JSON.parse(raw)
        setRestoredGen(saved)
        setClientMessage(saved.clientMessage)
        setGoal(saved.goal)
        setTone(saved.tone)
        setFactToggles(saved.factToggles)
        setFormCollapsed(true)
        restoreResults(saved.results, saved.generationId, saved.isFallback)
        setIsReturnUser(true)
      }
      const count = parseInt(localStorage.getItem('firmly_usage_count') ?? '0', 10)
      setUsageCount(count)
      const shown = localStorage.getItem('firmly_time_saved_shown') === '1'
      setTimeSavedShown(shown)
    } catch {}
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Collapse form when results arrive
  useEffect(() => {
    if (results && !loading) setFormCollapsed(true)
  }, [results, loading])

  // Load follow-up chain from DB when a generation is restored
  useEffect(() => {
    const id = restoredGen?.generationId
    if (!id) return
    setFollowupRestoring(true)
    fetch(`/api/followups?root_generation_id=${id}`)
      .then(r => r.json())
      .then(json => {
        if (json.chain?.length) {
          restoreEntries(json.chain.map((e: {
            generationId: string
            toneVariant: string
            responseText: string
            stratSummary: string
            stanceSummary: string | null
            complianceFlags: Record<string, boolean>
            scenarioClassification: Record<string, unknown>
          }) => ({
            generationId: e.generationId,
            toneVariant: e.toneVariant,
            data: {
              response_text: e.responseText,
              strategy_summary: e.stratSummary,
              stance_summary: e.stanceSummary,
              compliance_flags: e.complianceFlags,
              scenario_classification: e.scenarioClassification,
            },
          })))
        }
      })
      .catch(() => {})
      .finally(() => setFollowupRestoring(false))
  }, [restoredGen?.generationId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Persist generation to localStorage whenever results update
  useEffect(() => {
    if (!results || !generationId) return
    try {
      const data: PersistedGen = {
        results,
        generationId,
        isFallback,
        clientMessage,
        goal: goal ?? 'set_expectations_clearly',
        tone,
        factToggles,
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      setRestoredGen(null) // active results supersede restored ones
    } catch {}
  }, [results, generationId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Smart defaults on message change
  const handleMessageChange = useCallback((msg: string) => {
    setClientMessage(msg)

    if (msg.length > 30) {
      const defaults = detectSmartDefaults(msg)
      setDetectedContext(defaults.detectedContext)

      if (defaults.suggestedGoal && !goal) {
        setGoal(defaults.suggestedGoal)
      }
      if (defaults.suggestedToggles) {
        setFactToggles(prev => ({ ...prev, ...defaults.suggestedToggles }))
      }
    } else if (msg.length === 0) {
      setDetectedContext(null)
    }
  }, [goal])

  const handleGenerate = async () => {
    if (!clientMessage.trim() || !goal) return

    const formData: GenerateFormData = {
      client_message: clientMessage,
      goal,
      tone,
      length,
      profession: 'designer', // will be overridden by user profile in API
      fact_toggles: factToggles,
    }

    resetFollowup()
    optimisticDecrement()
    const ok = await generate(formData)
    if (ok) {
      try {
        const next = usageCount + 1
        setUsageCount(next)
        localStorage.setItem('firmly_usage_count', String(next))
        if (next >= 5 && !timeSavedShown) {
          setTimeSavedShown(true)
          localStorage.setItem('firmly_time_saved_shown', '1')
        }
      } catch {}
    }
  }

  const handleFollowup = useCallback(async (data: FollowupFormData) => {
    optimisticDecrement()
    await generateFollowup(data)
  }, [generateFollowup, optimisticDecrement])

  const handleRegenerate = useCallback(async (
    index: number,
    variantId: string,
    instruction: string,
    formData: GenerateFormData,
  ) => {
    optimisticDecrement()
    return regenerateVariant(index, variantId, instruction, formData)
  }, [regenerateVariant, optimisticDecrement])

  const handleReset = useCallback(() => {
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
    setRestoredGen(null)
    setFormCollapsed(false)
    reset()
    resetFollowup()
    setClientMessage('')
    setGoal(null)
    setTone('firm')
    setFactToggles(DEFAULT_TOGGLES)
    setDetectedContext(null)
  }, [reset, resetFollowup])

  const handleCopyVariant = useCallback((toneVariant: string, responseText: string) => {
    trackEvent('variant_copied', { tone_variant: toneVariant, generation_id: generationId })
    fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ copied_variant: toneVariant, response_text: responseText }),
    }).catch(() => {})
  }, [trackEvent, generationId])

  const formData: GenerateFormData = {
    client_message: clientMessage,
    goal: goal ?? 'set_expectations_clearly',
    tone,
    length,
    profession: 'designer',
    fact_toggles: factToggles,
  }

  // Merge live results with restored ones — live always wins
  const displayResults = results ?? restoredGen?.results ?? null
  const displayGenerationId = generationId ?? restoredGen?.generationId ?? null
  const displayIsFallback = results !== null ? isFallback : (restoredGen?.isFallback ?? false)

  const resultsRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (results && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [results])

  const canGenerate = Boolean(clientMessage.trim() && goal)

  return (
    <div className="min-h-screen flex flex-col">
      <Nav
        credits={credits?.credits}
        isAuthenticated={isAuthenticated}
        activeRoute="/app"
      />

      <main className="flex-1 w-full">
        {/* Subscription success banner */}
        {subscribedPlan && !bannerDismissed && (
          <div className="bg-[var(--success-bg)] border-b border-[var(--success)]/20">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
              <p className="text-sm text-[var(--success)] font-medium">
                Welcome to {subscribedPlan === 'pro' ? 'Pro' : 'Starter'}! Your credits are ready.
              </p>
              <button onClick={() => setBannerDismissed(true)} className="text-[var(--success)] opacity-60 hover:opacity-100 transition-opacity text-lg leading-none">×</button>
            </div>
          </div>
        )}

        {/* Payment past due warning */}
        {credits?.payment_past_due && (
          <div className="bg-[var(--warning-bg)] border-b border-[var(--warning)]/20">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
              <p className="text-sm text-[var(--warning)]">
                Your last payment failed. <a href="/pricing" className="font-medium underline">Update your billing</a> to keep access.
              </p>
            </div>
          </div>
        )}

        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-10">
          <header className="mb-6 sm:mb-8">
            <h1 className="font-display font-semibold text-2xl text-[var(--text-primary)]">
              {isReturnUser ? 'Let\'s handle this one cleanly.' : 'Reply generator'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Paste the message, choose your goal, get confident replies.
            </p>
          </header>

          <section className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] overflow-hidden" style={{ boxShadow: 'var(--shadow-md)' }}>
            {/* Collapsed summary row */}
            {formCollapsed ? (
              <div className="p-4 sm:p-5 space-y-3">
                <button
                  type="button"
                  onClick={() => setFormCollapsed(false)}
                  className="w-full flex items-start justify-between gap-3 text-left group"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[var(--text-tertiary)] mb-1">Client message</p>
                    <p className="text-sm text-[var(--text-primary)] truncate">{clientMessage}</p>
                    {goal && (
                      <span className="inline-block mt-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border)]">
                        {GOALS.find(g => g.id === goal)?.label ?? goal}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-[var(--accent)] font-medium group-hover:underline mt-0.5">Edit</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full flex items-center justify-center gap-2 rounded-[var(--radius)] px-4 py-2.5 text-sm font-semibold border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                  Generate another message
                </button>
              </div>
            ) : (
              <div className="p-5 sm:p-6 space-y-5">
                <ClientMessageInput
                  value={clientMessage}
                  onChange={handleMessageChange}
                  detectedContext={detectedContext}
                />

                <GoalSelector value={goal} onChange={setGoal} />

                <ToneChips value={tone} onChange={setTone} />

                <FactTogglesSection value={factToggles} onChange={setFactToggles} />

                {/* Error display */}
                {error && error !== 'NO_CREDITS' && error !== 'NOT_AUTH' && (
                  <div className="rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 px-4 py-3">
                    <p className="text-sm text-[var(--danger)]">{error}</p>
                  </div>
                )}

                {error === 'NO_CREDITS' && (
                  <div className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border)] px-4 py-4 space-y-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">You&apos;ve reached your limit.</p>
                    <p className="text-sm text-[var(--text-secondary)]">If this helped you handle real client situations, you can keep going anytime.</p>
                    <a href="/pricing" className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-[var(--radius-sm)] bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors">
                      Continue without second-guessing →
                    </a>
                    <p className="text-xs text-[var(--text-tertiary)]">No templates. No overthinking. Just clean, controlled replies when it matters.</p>
                  </div>
                )}

                <GenerateButton
                  onClick={handleGenerate}
                  loading={loading}
                  disabled={!canGenerate}
                  credits={creditsLoading ? null : credits?.credits}
                  isAuthenticated={isAuthenticated}
                />
              </div>
            )}
          </section>

          {(loading || displayResults) && (
            <section ref={resultsRef} className="mt-10 sm:mt-12 scroll-mt-24">
              {/* Identity trigger + usage-based dynamic messages */}
              {displayResults && !loading && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 animate-fade-in">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">Clear. Professional. In control.</p>
                  {timeSavedShown && (
                    <p className="text-xs text-[var(--text-tertiary)]">You&apos;ve saved ~{Math.round(usageCount * 6)}+ minutes of rewriting and second-guessing.</p>
                  )}
                  {!timeSavedShown && usageCount >= 4 && (
                    <p className="text-xs text-[var(--text-tertiary)]">You&apos;ve handled {usageCount} real client situations with this.</p>
                  )}
                  {!timeSavedShown && usageCount === 2 && (
                    <p className="text-xs text-[var(--text-tertiary)]">Notice how much easier this gets?</p>
                  )}
                </div>
              )}

              {loading && (
                <div className="space-y-4">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] p-5 space-y-3 animate-pulse-soft" style={{ animationDelay: `${i * 150}ms`, boxShadow: 'var(--shadow-sm)' }}>
                      <div className="flex items-center gap-3">
                        <div className="skeleton h-6 w-24 rounded-full" />
                        <div className="skeleton h-4 w-32" />
                      </div>
                      <div className="space-y-2">
                        <div className="skeleton h-4 w-full" />
                        <div className="skeleton h-4 w-5/6" />
                        <div className="skeleton h-4 w-4/6" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {displayResults && !loading && (
                <ResultsSection
                  results={displayResults}
                  formData={formData}
                  isFallback={displayIsFallback}
                  isPro={credits?.plan === 'pro'}
                  generationId={displayGenerationId}
                  followupLoading={followupLoading}
                  followupRestoring={followupRestoring}
                  followupEntries={followupEntries}
                  followupError={followupError}
                  onRegenerate={handleRegenerate}
                  onCopyVariant={handleCopyVariant}
                  onFollowup={handleFollowup}
                />
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

// Wrapper required because AppPageInner uses useSearchParams(), which Next.js 13+ requires
// to be inside a Suspense boundary for the prerender step.
export default function AppPage() {
  return (
    <Suspense fallback={null}>
      <AppPageInner />
    </Suspense>
  )
}
