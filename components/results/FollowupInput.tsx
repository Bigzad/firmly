'use client'

import { useState } from 'react'
import type { ToneVariant, GoalId, Profession, FactToggles, FollowupFormData } from '@/lib/types'

const TONE_CONFIG: Record<ToneVariant, { label: string; color: string; bg: string }> = {
  diplomatic: { label: 'Diplomatic', color: 'var(--tone-diplomatic-color)', bg: 'var(--tone-diplomatic-bg)' },
  firm: { label: 'Firm', color: 'var(--tone-firm-color)', bg: 'var(--tone-firm-bg)' },
  'boundary-setting': { label: 'Boundary-setting', color: 'var(--tone-boundary-color)', bg: 'var(--tone-boundary-bg)' },
}

interface FollowupInputProps {
  parentGenerationId: string
  defaultToneVariant: ToneVariant
  defaultGoal: GoalId
  defaultProfession: Profession
  defaultFactToggles: FactToggles
  onGenerate: (data: FollowupFormData) => Promise<void>
  loading: boolean
  error?: string | null
  showToneSelector?: boolean
}

export function FollowupInput({
  parentGenerationId,
  defaultToneVariant,
  defaultGoal,
  defaultProfession,
  defaultFactToggles,
  onGenerate,
  loading,
  error,
  showToneSelector = true,
}: FollowupInputProps) {
  const [selectedTone, setSelectedTone] = useState<ToneVariant>(defaultToneVariant)
  const [message, setMessage] = useState('')

  const handleSubmit = async () => {
    if (!message.trim() || loading) return
    await onGenerate({
      parent_generation_id: parentGenerationId,
      selected_tone_variant: selectedTone,
      client_followup_message: message.trim(),
      goal: defaultGoal,
      profession: defaultProfession,
      fact_toggles: defaultFactToggles,
    })
  }

  return (
    <div className="space-y-4">
      {/* Tone selector — only on first follow-up */}
      {showToneSelector && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Which message did you send?</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TONE_CONFIG) as ToneVariant[]).map(tone => {
              const cfg = TONE_CONFIG[tone]
              const active = selectedTone === tone
              return (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setSelectedTone(tone)}
                  className={`flex-1 py-1.5 rounded-full text-sm font-medium border transition-all duration-150 ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cfg.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Client follow-up message */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-[var(--text-secondary)]">Client&apos;s reply</p>
        <textarea
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Paste what the client said next..."
          rows={4}
          className="w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-input)] px-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-placeholder)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition-colors"
          disabled={loading}
        />
      </div>

      {error && error !== 'NO_CREDITS' && (
        <div className="rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 px-3 py-2">
          <p className="text-xs text-[var(--danger)]">{error}</p>
        </div>
      )}

      {error === 'NO_CREDITS' && (
        <div className="rounded-[var(--radius-sm)] bg-[var(--warning-bg)] border border-[var(--warning)]/20 px-3 py-2">
          <p className="text-xs text-[var(--warning)]">
            No credits remaining. <a href="/pricing" className="font-medium underline">Upgrade your plan</a> to continue.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!message.trim() || loading}
        className="w-full flex items-center justify-center gap-2 rounded-[var(--radius)] px-4 py-2.5 text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ background: 'var(--accent)', color: '#fff' }}
      >
        {loading ? (
          <>
            <span className="inline-block w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Generating…
          </>
        ) : (
          'Generate Follow-Up →'
        )}
      </button>
    </div>
  )
}
