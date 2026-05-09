'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { PROFESSIONS, TONES, LENGTHS, ISSUE_CONTEXTS, RELATIONSHIP_PRIORITIES } from '@/lib/constants'

type Step = 0 | 1 | 2 | 3

interface OnboardingData {
  first_name: string
  last_name: string
  primary_gig: string
  secondary_gig: string
  tertiary_gig: string
  revision_policy: string
  scope_policy: string
  payment_policy: string
  relationship_priority: string
  preferred_tone: string
  preferred_length: string
}

const DEFAULT_DATA: OnboardingData = {
  first_name: '',
  last_name: '',
  primary_gig: '',
  secondary_gig: '',
  tertiary_gig: '',
  revision_policy: '',
  scope_policy: '',
  payment_policy: '',
  relationship_priority: '',
  preferred_tone: 'balanced',
  preferred_length: 'medium',
}

const POLICY_EXAMPLES = {
  revision_policy: ['2 revision rounds included', '1 round of revisions, additional charged at hourly rate', 'Unlimited revisions within scope'],
  scope_policy: ['Any additions require a new quote', 'Changes over 20% of scope need a new agreement', 'Scope changes billed at day rate'],
  payment_policy: ['50% upfront, 50% on delivery', 'Full payment before delivery', 'Net 30 payment terms'],
}

export default function OnboardingPage() {
  const router = useRouter()
  const [startStep, setStartStep] = useState<Step | null>(null) // null = loading
  const [step, setStep] = useState<Step>(0)
  const [data, setData] = useState<OnboardingData>(DEFAULT_DATA)
  const [saving, setSaving] = useState(false)

  // Determine start step: skip name step for Google/OAuth users
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.replace('/sign-in')
        return
      }

      const provider = user.app_metadata?.provider ?? 'email'
      const isOAuth = provider !== 'email'

      if (isOAuth) {
        // Pre-fill name from OAuth metadata if available
        const meta = user.user_metadata ?? {}
        const fullName: string = meta.full_name ?? meta.name ?? ''
        const [firstName = '', ...rest] = fullName.split(' ')
        const lastName = rest.join(' ')
        setData(prev => ({ ...prev, first_name: firstName, last_name: lastName }))
        setStep(1)
        setStartStep(1)
      } else {
        setStep(0)
        setStartStep(0)
      }
    })
  }, [router])

  const update = (key: keyof OnboardingData, value: string) =>
    setData(prev => ({ ...prev, [key]: value }))

  const canProceedStep0 = data.first_name.trim().length > 0
  const canProceedStep1 = Boolean(data.primary_gig)
  const canProceedStep2 = true
  const canProceedStep3 = Boolean(data.preferred_tone && data.preferred_length)

  const canProceed = step === 0 ? canProceedStep0
    : step === 1 ? canProceedStep1
    : step === 2 ? canProceedStep2
    : canProceedStep3

  const handleFinish = async () => {
    setSaving(true)
    try {
      await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: {
            first_name: data.first_name.trim() || null,
            last_name: data.last_name.trim() || null,
            primary_gig: data.primary_gig,
            secondary_gig: data.secondary_gig || null,
            tertiary_gig: data.tertiary_gig || null,
            preferred_tone: data.preferred_tone,
            preferred_length: data.preferred_length,
            onboarding_complete: true,
          },
          policy: {
            revision_policy: data.revision_policy || null,
            scope_policy: data.scope_policy || null,
            payment_policy: data.payment_policy || null,
            relationship_priority: data.relationship_priority || null,
          },
        }),
      })
      router.push('/app')
    } catch {
      setSaving(false)
    }
  }

  const goNext = () => {
    if (step < 3) setStep((step + 1) as Step)
    else handleFinish()
  }

  const goBack = () => {
    if (step > (startStep ?? 0)) setStep((step - 1) as Step)
  }

  // Steps visible in stepper (exclude step 0 for OAuth users)
  const STEPS = [
    ...(startStep === 0 ? [{ label: 'Your name', num: 0 as Step }] : []),
    { label: 'Your work', num: 1 as Step },
    { label: 'Your policies', num: 2 as Step },
    { label: 'Your style', num: 3 as Step },
  ]

  if (startStep === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <svg className="animate-spin w-5 h-5 text-[var(--text-tertiary)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="font-display font-semibold text-2xl text-[var(--text-primary)]">
            Let&apos;s set you up
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-2">
            Firmly will use this to personalize your replies.
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-2 mb-8">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center gap-2 flex-1">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${step >= s.num ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-muted)] text-[var(--text-tertiary)]'}`}>
                {step > s.num ? (
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                  </svg>
                ) : i + 1}
              </div>
              <span className={`text-xs ${step === s.num ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-tertiary)]'}`}>{s.label}</span>
              {i < STEPS.length - 1 && <div className="flex-1 h-px bg-[var(--border)]" />}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-7 space-y-6" style={{ boxShadow: 'var(--shadow-lg)' }}>

          {/* Step 0 — Name */}
          {step === 0 && (
            <div className="space-y-5 animate-slide-up">
              <p className="text-sm text-[var(--text-secondary)]">
                What should we call you?
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-[var(--text-primary)]">
                    First name <span className="text-[var(--danger)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={data.first_name}
                    onChange={e => update('first_name', e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && canProceedStep0 && goNext()}
                    placeholder="Alex"
                    autoFocus
                    className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/10 transition-colors"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-[var(--text-primary)]">
                    Last name <span className="text-[var(--text-tertiary)] font-normal">— optional</span>
                  </label>
                  <input
                    type="text"
                    value={data.last_name}
                    onChange={e => update('last_name', e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && canProceedStep0 && goNext()}
                    placeholder="Morgan"
                    className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/10 transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 1 — Your work */}
          {step === 1 && (
            <div className="space-y-5 animate-slide-up">
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-primary)]">
                  What do you do? <span className="text-[var(--danger)]">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {PROFESSIONS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => update('primary_gig', p.id)}
                      className={`px-4 py-2 rounded-full text-sm border transition-all ${data.primary_gig === p.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {data.primary_gig && (
                <div className="space-y-2 animate-slide-up">
                  <label className="text-sm font-medium text-[var(--text-secondary)]">Secondary (optional)</label>
                  <div className="flex flex-wrap gap-2">
                    {PROFESSIONS.filter(p => p.id !== data.primary_gig).map(p => (
                      <button key={p.id} type="button"
                        onClick={() => update('secondary_gig', data.secondary_gig === p.id ? '' : p.id)}
                        className={`px-3.5 py-1.5 rounded-full text-sm border transition-all ${data.secondary_gig === p.id ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-strong)] font-medium' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                      >{p.label}</button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-secondary)]">What type of issues do you deal with most? (optional)</label>
                <div className="flex flex-wrap gap-2">
                  {ISSUE_CONTEXTS.map(ctx => (
                    <button key={ctx} type="button"
                      onClick={() => update('tertiary_gig', data.tertiary_gig === ctx ? '' : ctx)}
                      className={`px-3.5 py-1.5 rounded-full text-sm border transition-all ${data.tertiary_gig === ctx ? 'bg-[var(--accent-warm-bg)] text-[var(--accent-warm)] border-[var(--accent-warm)]/40 font-medium' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                    >{ctx}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 2 — Policies */}
          {step === 2 && (
            <div className="space-y-5 animate-slide-up">
              <p className="text-sm text-[var(--text-secondary)]">
                These will be woven into your replies when relevant. You can always update them in Settings.
              </p>

              {(['revision_policy', 'scope_policy', 'payment_policy'] as const).map(key => (
                <div key={key} className="space-y-2">
                  <label className="text-sm font-medium text-[var(--text-primary)]">
                    {key === 'revision_policy' ? 'Revision policy' : key === 'scope_policy' ? 'Scope policy' : 'Payment terms'}
                    <span className="text-[var(--text-tertiary)] font-normal ml-1">— optional</span>
                  </label>
                  <input
                    type="text"
                    value={data[key]}
                    onChange={e => update(key, e.target.value)}
                    placeholder={POLICY_EXAMPLES[key][0]}
                    className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]/10 transition-colors"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {POLICY_EXAMPLES[key].slice(1).map(ex => (
                      <button key={ex} type="button" onClick={() => update(key, ex)}
                        className="text-xs px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] border border-[var(--border)] transition-colors"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-primary)]">Client relationship priority</label>
                <div className="flex gap-2">
                  {RELATIONSHIP_PRIORITIES.map(r => (
                    <button key={r.id} type="button" onClick={() => update('relationship_priority', r.id)}
                      className={`flex-1 py-2 rounded-[var(--radius)] text-sm border transition-all ${data.relationship_priority === r.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                    >{r.label}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 3 — Style */}
          {step === 3 && (
            <div className="space-y-5 animate-slide-up">
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-primary)]">Preferred reply tone</label>
                <div className="flex gap-2">
                  {TONES.map(t => (
                    <button key={t.id} type="button" onClick={() => update('preferred_tone', t.id)}
                      className={`flex-1 py-2 rounded-full text-sm border transition-all ${data.preferred_tone === t.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                    >{t.label}</button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--text-primary)]">Preferred reply length</label>
                <div className="flex gap-2">
                  {LENGTHS.map(l => (
                    <button key={l.id} type="button" onClick={() => update('preferred_length', l.id)}
                      className={`flex-1 py-2.5 rounded-[var(--radius)] text-sm border transition-all ${data.preferred_length === l.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                    >
                      <span className="block font-medium">{l.label}</span>
                      <span className="block text-xs opacity-70">{l.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview */}
              <div className="rounded-[var(--radius)] bg-[var(--bg-subtle)] p-4 border border-[var(--border)]">
                <p className="text-xs text-[var(--text-tertiary)] mb-2 font-medium uppercase tracking-wide">Your defaults</p>
                <div className="flex flex-wrap gap-2">
                  {data.first_name && (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)] text-[var(--text-secondary)]">
                      {data.first_name}{data.last_name ? ` ${data.last_name}` : ''}
                    </span>
                  )}
                  <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)] text-[var(--text-secondary)]">
                    {PROFESSIONS.find(p => p.id === data.primary_gig)?.label}
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)] text-[var(--text-secondary)]">
                    {TONES.find(t => t.id === data.preferred_tone)?.label} tone
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)] text-[var(--text-secondary)]">
                    {LENGTHS.find(l => l.id === data.preferred_length)?.label} length
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={goBack}
              className={`text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors ${step <= (startStep ?? 0) ? 'invisible' : ''}`}
            >
              ← Back
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={goNext}
                disabled={!canProceed}
                className="px-5 py-2 rounded-[var(--radius)] bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                style={{ boxShadow: 'var(--shadow-sm)' }}
              >
                Continue →
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={!canProceedStep3 || saving}
                className="px-5 py-2 rounded-[var(--radius)] bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-all flex items-center gap-2"
                style={{ boxShadow: 'var(--shadow-sm)' }}
              >
                {saving ? (
                  <><svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Saving…</>
                ) : 'Start using Firmly →'}
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-[var(--text-tertiary)] mt-4">
          You can update all of this in Settings later.
        </p>
      </div>
    </div>
  )
}
