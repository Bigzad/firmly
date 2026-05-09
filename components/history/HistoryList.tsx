'use client'

import { useState } from 'react'
import type { GenerationWithRegen, GenerationVariantWithRegen } from '@/lib/types'

const VARIANT_LABELS: Record<string, string> = {
  diplomatic: 'Diplomatic',
  firm: 'Firm',
  'boundary-setting': 'Boundary-setting',
}

const VARIANT_COLORS: Record<string, { color: string; bg: string }> = {
  diplomatic: { color: 'var(--tone-diplomatic-color)', bg: 'var(--tone-diplomatic-bg)' },
  firm: { color: 'var(--tone-firm-color)', bg: 'var(--tone-firm-bg)' },
  'boundary-setting': { color: 'var(--tone-boundary-color)', bg: 'var(--tone-boundary-bg)' },
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback for older browsers
      const el = document.createElement('textarea')
      el.value = text
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="shrink-0 text-xs px-2.5 py-1 rounded-[var(--radius-sm)] border transition-colors"
      style={copied
        ? { background: 'var(--success-bg)', color: 'var(--success)', borderColor: 'var(--success)' }
        : { background: 'var(--bg-subtle)', color: 'var(--text-tertiary)', borderColor: 'var(--border)' }
      }
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function VariantBlock({ variant }: { variant: GenerationVariantWithRegen }) {
  const config = VARIANT_COLORS[variant.tone_variant] ?? { color: '#555', bg: '#f5f5f5' }
  const label = VARIANT_LABELS[variant.tone_variant] ?? variant.tone_variant
  const regens = variant.regeneration_requests ?? []
  // Show latest text: last refinement if any, otherwise original
  const latestText = regens.length > 0 ? regens[regens.length - 1].result_text : null

  return (
    <div className="rounded-[var(--radius)] border border-[var(--border)] overflow-hidden">
      {/* Variant header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)]" style={{ background: config.bg }}>
        <span
          className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold"
          style={{ background: config.color, color: '#fff' }}
        >
          {label}
        </span>
        <CopyButton text={latestText ?? variant.response_text} />
      </div>

      {/* Original response */}
      <div className="px-4 py-3">
        <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
          {variant.response_text}
        </p>
      </div>

      {/* Refinements */}
      {regens.length > 0 && (
        <div className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
          {regens.map((r, i) => (
            <div key={r.id} className="px-4 py-3 bg-[var(--bg-subtle)]">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)]">
                    Refinement {i + 1}
                  </span>
                  <span className="text-[10px] text-[var(--text-tertiary)] italic">
                    &ldquo;{r.instruction}&rdquo;
                  </span>
                </div>
                <CopyButton text={r.result_text} />
              </div>
              <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                {r.result_text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function HistoryItem({ gen }: { gen: GenerationWithRegen }) {
  const [expanded, setExpanded] = useState(false)
  const date = new Date(gen.created_at)
  const variants = gen.generation_variants ?? []
  const totalRefinements = variants.reduce((n, v) => n + (v.regeneration_requests?.length ?? 0), 0)

  return (
    <div
      className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] overflow-hidden"
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      {/* Header — always visible */}
      <div className="px-5 py-4 space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {gen.parent_generation_id && (
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-tertiary)] border border-[var(--border)]">
                  ↩ Follow-up
                </span>
              )}
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border)]">
                {gen.goal.replace(/_/g, ' ')}
              </span>
              <span className="text-xs text-[var(--text-tertiary)]">
                {gen.tone} · {gen.profession}
              </span>
              {totalRefinements > 0 && (
                <span className="text-xs text-[var(--text-tertiary)]">
                  · {totalRefinements} refinement{totalRefinements !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">
              &ldquo;{gen.client_message.slice(0, 160)}{gen.client_message.length > 160 ? '…' : ''}&rdquo;
            </p>
          </div>
          <div className="shrink-0 text-right space-y-1">
            <p className="text-xs text-[var(--text-tertiary)]">
              {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </p>
            <p className="text-xs text-[var(--text-tertiary)]">
              {date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>

        {variants.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:opacity-80 transition-opacity"
          >
            <svg
              width="12" height="12" viewBox="0 0 12 12" fill="none"
              className="transition-transform"
              style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
            >
              <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {expanded ? 'Collapse replies' : `Show ${variants.length} replies`}
          </button>
        )}
      </div>

      {/* Expanded: full variants + refinements */}
      {expanded && variants.length > 0 && (
        <div className="border-t border-[var(--border)] px-5 py-4 space-y-3">
          {/* Full client message when expanded */}
          {gen.client_message.length > 160 && (
            <div className="rounded-[var(--radius)] bg-[var(--bg-subtle)] px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-tertiary)] mb-1.5">Client message</p>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">{gen.client_message}</p>
            </div>
          )}
          {variants.map(v => (
            <VariantBlock key={v.id} variant={v} />
          ))}
        </div>
      )}
    </div>
  )
}

export function HistoryList({ items }: { items: GenerationWithRegen[] }) {
  return (
    <div className="space-y-4">
      {items.map(gen => (
        <HistoryItem key={gen.id} gen={gen} />
      ))}
    </div>
  )
}
