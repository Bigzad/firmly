'use client'

import { useEffect, useRef } from 'react'
import { MAX_CLIENT_MESSAGE_CHARS } from '@/lib/constants'

interface ClientMessageInputProps {
  value: string
  onChange: (value: string) => void
  detectedContext?: string | null
}

export function ClientMessageInput({ value, onChange, detectedContext }: ClientMessageInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const count = value.length
  const isNearLimit = count > MAX_CLIENT_MESSAGE_CHARS * 0.85
  const isAtLimit = count >= MAX_CLIENT_MESSAGE_CHARS

  // Auto-resize textarea so the page owns scrolling.
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <label className="text-sm font-medium text-[var(--text-primary)]">
          Client message <span className="text-[var(--danger)]">*</span>
        </label>
        <span className={`text-xs tabular-nums transition-colors ${isAtLimit ? 'text-[var(--danger)]' : isNearLimit ? 'text-[var(--warning)]' : 'text-[var(--text-tertiary)]'}`}>
          {count.toLocaleString()} / {MAX_CLIENT_MESSAGE_CHARS.toLocaleString()}
        </span>
      </div>

      <div className="relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={e => onChange(e.target.value.slice(0, MAX_CLIENT_MESSAGE_CHARS))}
          placeholder="Paste a difficult client message… (scope creep, late payment, revision demands, pushback)"
          rows={5}
          className="w-full resize-none rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/10 min-h-[120px]"
          style={{ boxShadow: 'var(--shadow-sm)' }}
        />
      </div>

      {detectedContext && (
        <div className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--accent-warm-bg)] px-3 py-2 animate-fade-in">
          <span className="text-[var(--accent-warm)]">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1Zm0 1.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM8 10a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm.75-5.25v4.5h-1.5v-4.5h1.5Z"/>
            </svg>
          </span>
          <p className="text-xs text-[var(--accent-warm)]">
            Auto-detected: <strong>{detectedContext}</strong>
          </p>
        </div>
      )}
    </div>
  )
}
