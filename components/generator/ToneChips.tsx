'use client'

import { TONES } from '@/lib/constants'
import type { Tone } from '@/lib/types'

interface ToneChipsProps {
  value: Tone
  onChange: (tone: Tone) => void
}

const TONE_DESCRIPTIONS: Record<Tone, string> = {
  diplomatic: 'Keeps the relationship intact.',
  balanced: 'Clear boundaries without tension.',
  firm: 'Direct and controlled.',
  assertive: 'No room for misinterpretation.',
}

export function ToneChips({ value, onChange }: ToneChipsProps) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-[var(--text-primary)]">Tone</label>
      <div className="flex gap-2">
        {TONES.map(tone => (
          <button
            key={tone.id}
            type="button"
            onClick={() => onChange(tone.id)}
            className={`
              flex-1 py-1.5 rounded-full text-sm font-medium border transition-all duration-150
              ${value === tone.id
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }
            `}
          >
            {tone.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-[var(--text-tertiary)]">{TONE_DESCRIPTIONS[value]}</p>
    </div>
  )
}
