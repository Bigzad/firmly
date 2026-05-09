'use client'

import { useState } from 'react'
import { FACT_TOGGLES } from '@/lib/constants'
import type { FactToggles } from '@/lib/types'

interface FactTogglesProps {
  value: FactToggles
  onChange: (toggles: FactToggles) => void
}

export function FactTogglesSection({ value, onChange }: FactTogglesProps) {
  const [open, setOpen] = useState(false)
  const activeCount = Object.values(value).filter(Boolean).length

  const toggle = (key: keyof FactToggles) => {
    onChange({ ...value, [key]: !value[key] })
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
      >
        <span className="flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" className="text-[var(--text-tertiary)]">
            <path d="M14 10.5a.5.5 0 0 0-.5-.5h-3a.5.5 0 0 0 0 1h3a.5.5 0 0 0 .5-.5zm-7 0a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 0 0 1h4a.5.5 0 0 0 .5-.5zM14 5.5a.5.5 0 0 0-.5-.5h-7a.5.5 0 0 0 0 1h7a.5.5 0 0 0 .5-.5zM4.5 5a.5.5 0 0 0 0 1h-2a.5.5 0 0 0 0-1h2z"/>
          </svg>
          Add context
          {activeCount > 0 && (
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[var(--accent)] text-white text-[10px] font-semibold">
              {activeCount}
            </span>
          )}
        </span>
        <svg
          width="14" height="14" viewBox="0 0 16 16" fill="currentColor"
          className={`text-[var(--text-tertiary)] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708z"/>
        </svg>
      </button>

      {open && (
        <div className="pt-1 space-y-3 animate-slide-up">
          <div className="flex flex-wrap gap-2">
            {FACT_TOGGLES.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => toggle(t.id)}
                className={`
                  inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm border transition-all duration-150
                  ${value[t.id]
                    ? 'bg-[var(--accent-warm-bg)] text-[var(--accent-warm)] border-[var(--accent-warm)]/40 font-medium'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)]'
                  }
                `}
              >
                {value[t.id] && (
                  <svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor">
                    <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                  </svg>
                )}
                {t.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[var(--text-tertiary)]">Custom detail (optional)</label>
            <textarea
              placeholder="Any specific context you want included…"
              maxLength={500}
              rows={2}
              className="w-full resize-none rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]/10"
            />
          </div>
        </div>
      )}
    </div>
  )
}
