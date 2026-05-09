'use client'

import { useState, useEffect } from 'react'
import { useProfile } from '@/hooks/useProfile'
import { useCredits } from '@/hooks/useCredits'
import { Nav } from '@/components/Nav'
import { PROFESSIONS, TONES, LENGTHS, RELATIONSHIP_PRIORITIES, VOICE_STYLE_OPTIONS } from '@/lib/constants'
import Link from 'next/link'

export default function SettingsPage() {
  const { profile, policy, loading, updateProfile } = useProfile()
  const { credits } = useCredits()

  const [form, setForm] = useState({
    primary_gig: '',
    preferred_tone: 'balanced',
    preferred_length: 'medium',
    revision_policy: '',
    scope_policy: '',
    payment_policy: '',
    relationship_priority: '',
  })
  const [styleRules, setStyleRules] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (profile || policy) {
      setForm({
        primary_gig: profile?.primary_gig ?? '',
        preferred_tone: profile?.preferred_tone ?? 'balanced',
        preferred_length: profile?.preferred_length ?? 'medium',
        revision_policy: policy?.revision_policy ?? '',
        scope_policy: policy?.scope_policy ?? '',
        payment_policy: policy?.payment_policy ?? '',
        relationship_priority: policy?.relationship_priority ?? '',
      })
      setStyleRules(profile?.style_rules ?? [])
    }
  }, [profile, policy])

  const handleSave = async () => {
    setSaving(true)
    const ok = await updateProfile({
      profile: {
        primary_gig: form.primary_gig as import('@/lib/types').Profession,
        preferred_tone: form.preferred_tone as import('@/lib/types').Tone,
        preferred_length: form.preferred_length as import('@/lib/types').Length,
        style_rules: styleRules,
      },
      policy: {
        revision_policy: form.revision_policy || undefined,
        scope_policy: form.scope_policy || undefined,
        payment_policy: form.payment_policy || undefined,
        relationship_priority: form.relationship_priority || undefined,
      },
    })
    setSaving(false)
    if (ok) {
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
  }

  const update = (key: string, value: string) => setForm(prev => ({ ...prev, [key]: value }))

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Nav isAuthenticated={true} activeRoute="/settings" />
        <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
          <div className="skeleton h-8 w-32" />
          {[1,2,3].map(i => <div key={i} className="skeleton h-24 w-full rounded-[var(--radius-lg)]" />)}
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Nav credits={credits?.credits} isAuthenticated={true} activeRoute="/settings" />

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-display font-semibold text-2xl text-[var(--text-primary)]">Settings</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">Manage your profile, policies, and defaults.</p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className={`px-4 py-2 rounded-[var(--radius)] text-sm font-medium transition-all ${saved ? 'bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success)]/30' : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'} disabled:opacity-50`}
            style={{ boxShadow: 'var(--shadow-sm)' }}
          >
            {saving ? 'Saving…' : saved ? '✓ Saved' : 'Save changes'}
          </button>
        </div>

        {/* Plan */}
        <section className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-5 space-y-3" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <h2 className="font-medium text-sm text-[var(--text-primary)]">Plan & Credits</h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">{credits?.credits ?? 0}</strong> credits remaining
                · <span className="capitalize">{credits?.plan ?? 'free'}</span> plan
              </p>
            </div>
            <Link href="/pricing" className="text-sm font-medium text-[var(--accent)] hover:underline">
              Upgrade →
            </Link>
          </div>
        </section>

        {/* Profile */}
        <section className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-5 space-y-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <h2 className="font-medium text-sm text-[var(--text-primary)]">Your profile</h2>

          <div className="space-y-2">
            <label className="text-sm text-[var(--text-secondary)]">Primary profession</label>
            <div className="flex flex-wrap gap-2">
              {PROFESSIONS.map(p => (
                <button key={p.id} type="button" onClick={() => update('primary_gig', p.id)}
                  className={`px-3.5 py-1.5 rounded-full text-sm border transition-all ${form.primary_gig === p.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                >{p.label}</button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm text-[var(--text-secondary)]">Default tone</label>
            <div className="flex gap-2">
              {TONES.map(t => (
                <button key={t.id} type="button" onClick={() => update('preferred_tone', t.id)}
                  className={`flex-1 py-1.5 rounded-full text-sm border transition-all ${form.preferred_tone === t.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                >{t.label}</button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm text-[var(--text-secondary)]">Default length</label>
            <div className="flex gap-2">
              {LENGTHS.map(l => (
                <button key={l.id} type="button" onClick={() => update('preferred_length', l.id)}
                  className={`flex-1 py-2 rounded-[var(--radius)] text-sm border transition-all text-center ${form.preferred_length === l.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                >
                  <span className="block font-medium">{l.label}</span>
                  <span className="block text-xs opacity-70">{l.description}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Your Voice */}
        <section className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-5 space-y-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <div>
            <h2 className="font-medium text-sm text-[var(--text-primary)]">Your Voice</h2>
            <p className="text-xs text-[var(--text-tertiary)] mt-0.5">These rules are applied to every reply automatically.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {VOICE_STYLE_OPTIONS.map(opt => {
              const active = styleRules.includes(opt.rule)
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStyleRules(prev =>
                    active ? prev.filter(r => r !== opt.rule) : [...prev, opt.rule]
                  )}
                  className={`px-3.5 py-1.5 rounded-full text-sm border transition-all ${active ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
          {styleRules.length > 0 && (
            <p className="text-xs text-[var(--text-tertiary)]">
              {styleRules.length} rule{styleRules.length > 1 ? 's' : ''} active — applied on every generation.
            </p>
          )}
        </section>

        {/* Policies */}
        <section className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-5 space-y-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <h2 className="font-medium text-sm text-[var(--text-primary)]">Your policies</h2>
          <p className="text-xs text-[var(--text-tertiary)]">These are woven into replies when relevant.</p>

          {(['revision_policy', 'scope_policy', 'payment_policy'] as const).map(key => (
            <div key={key} className="space-y-1.5">
              <label className="text-sm text-[var(--text-secondary)]">
                {key === 'revision_policy' ? 'Revision policy' : key === 'scope_policy' ? 'Scope policy' : 'Payment terms'}
              </label>
              <input
                type="text"
                value={form[key]}
                onChange={e => update(key, e.target.value)}
                placeholder="e.g. 2 revision rounds included"
                className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]/10 transition-colors"
              />
            </div>
          ))}

          <div className="space-y-2">
            <label className="text-sm text-[var(--text-secondary)]">Relationship priority</label>
            <div className="flex gap-2">
              {RELATIONSHIP_PRIORITIES.map(r => (
                <button key={r.id} type="button" onClick={() => update('relationship_priority', r.id)}
                  className={`flex-1 py-2 rounded-[var(--radius)] text-sm border transition-all ${form.relationship_priority === r.id ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'}`}
                >{r.label}</button>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
