'use client'

import { useState } from 'react'
import type { VariantResult, GenerateFormData } from '@/lib/types'
import { CopyButton } from './CopyButton'
import { ComplianceFlagsDisplay } from './ComplianceFlags'
import { REFINE_CHIPS_BASIC, REFINE_CHIPS_PRO } from '@/lib/constants'

const VARIANT_CONFIG = {
  diplomatic: { label: 'Diplomatic', color: 'var(--tone-diplomatic-color)', bg: 'var(--tone-diplomatic-bg)', desc: 'Professional & considerate', recommended: false },
  firm: { label: 'Firm', color: 'var(--tone-firm-color)', bg: 'var(--tone-firm-bg)', desc: 'Direct & clear', recommended: true },
  'boundary-setting': { label: 'Boundary-setting', color: 'var(--tone-boundary-color)', bg: 'var(--tone-boundary-bg)', desc: 'Clear & non-negotiable', recommended: false },
}

interface VariantCardProps {
  variant: VariantResult
  variantId?: string
  index: number
  formData: GenerateFormData
  isPro?: boolean
  collapsed?: boolean
  onRegenerate?: (index: number, variantId: string, instruction: string, formData: GenerateFormData) => Promise<unknown>
  onCopy?: (toneVariant: string, responseText: string) => void
  onToggleCollapse?: () => void
  delay?: number
}

export function VariantCard({ variant, variantId, index, formData, isPro = false, collapsed = false, onRegenerate, onCopy, onToggleCollapse, delay = 0 }: VariantCardProps) {
  const [showStrategy, setShowStrategy] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [driftWarning, setDriftWarning] = useState(false)
  const [justCopied, setJustCopied] = useState(false)
  const config = VARIANT_CONFIG[variant.tone_variant]

  const handleCopy = (toneVariant: string, responseText: string) => {
    setJustCopied(true)
    onCopy?.(toneVariant, responseText)
  }

  const handleRefine = async (chipId: string, instruction: string) => {
    if (!onRegenerate || !variantId || regenerating) return
    setRegenerating(true)
    setDriftWarning(false)
    // Track refinement for adaptation
    fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refine_chip: chipId }),
    }).catch(() => {})
    try {
      const result = await onRegenerate(index, variantId, instruction, formData) as { drift_warning?: boolean } | null
      if (result?.drift_warning) setDriftWarning(true)
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden animate-slide-up"
      style={{
        animationDelay: `${delay}ms`,
        opacity: 0,
        boxShadow: 'var(--shadow-md)',
      }}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-5 py-3 ${!collapsed ? 'border-b border-[var(--border)]' : ''} ${collapsed ? 'cursor-pointer' : ''}`}
        style={{ background: config.bg }}
        onClick={collapsed ? onToggleCollapse : undefined}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
            style={{ background: config.color, color: '#fff' }}
          >
            {config.label}
          </span>
          {!collapsed && <span className="text-xs text-[var(--text-tertiary)]">{config.desc}</span>}
          {!collapsed && config.recommended && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--bg-subtle)] text-[var(--text-tertiary)] border border-[var(--border)]">
              Recommended
            </span>
          )}
          {collapsed && (
            <span className="text-xs text-[var(--text-tertiary)]">Click to expand</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!collapsed && (
            <CopyButton
              text={variant.response_text}
              onCopy={() => handleCopy(variant.tone_variant, variant.response_text)}
            />
          )}
          <button
            type="button"
            onClick={e => { e.stopPropagation(); onToggleCollapse?.() }}
            className="w-6 h-6 flex items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-colors"
            aria-label={collapsed ? 'Expand' : 'Collapse'}
          >
            <svg
              width="12" height="12" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              className="transition-transform duration-200"
              style={{ transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      {/* Response text */}
      {!collapsed && (
      <div className="px-5 py-4">
        {regenerating ? (
          <div className="space-y-2">
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
            <div className="skeleton h-4 w-4/6" />
          </div>
        ) : (
          <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
            {variant.response_text}
          </p>
        )}
      </div>
      )}

      {/* First-win trigger */}
      {!collapsed && justCopied && (
        <div className="mx-5 mb-1 rounded-[var(--radius-sm)] bg-[var(--success-bg)] border border-[var(--success)]/20 px-3 py-2 animate-fade-in">
          <p className="text-xs text-[var(--success)] font-medium">You just handled that better than most freelancers would.</p>
        </div>
      )}

      {/* Footer */}
      {!collapsed && <div className="px-5 pb-4 space-y-3">
        {/* Compliance + Strategy */}
        <div className="flex items-start justify-between gap-3">
          <ComplianceFlagsDisplay flags={variant.compliance_flags} />
          <button
            type="button"
            onClick={() => setShowStrategy(!showStrategy)}
            className="shrink-0 text-xs text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] underline underline-offset-2 transition-colors"
          >
            {showStrategy ? 'Hide strategy' : 'Strategy'}
          </button>
        </div>

        {showStrategy && variant.strategy_summary && (
          <div className="rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] px-3 py-2.5 animate-fade-in">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{variant.strategy_summary}</p>
          </div>
        )}

        {driftWarning && (
          <div className="rounded-[var(--radius-sm)] bg-[var(--warning-bg)] px-3 py-2 animate-fade-in">
            <p className="text-xs text-[var(--warning)]">Reply changed significantly from the original. Review before sending.</p>
          </div>
        )}

        {/* Refine chips */}
        {onRegenerate && (
          <div className="pt-1 border-t border-[var(--border)]">
            <p className="text-[10px] text-[var(--text-tertiary)] mb-2 font-medium uppercase tracking-wide">Refine</p>
            <div className="flex flex-wrap gap-1.5">
              {REFINE_CHIPS_BASIC.map(chip => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleRefine(chip.id, chip.instruction)}
                  disabled={regenerating}
                  className="inline-flex items-center px-2.5 py-1 rounded-full text-xs border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {chip.label}
                </button>
              ))}
              {REFINE_CHIPS_PRO.map(chip => (
                isPro ? (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleRefine(chip.id, chip.instruction)}
                    disabled={regenerating}
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {chip.label}
                  </button>
                ) : (
                  <span
                    key={chip.id}
                    title="Upgrade to Pro"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border border-[var(--border)] bg-[var(--bg)] text-[var(--text-tertiary)] cursor-not-allowed opacity-60"
                  >
                    {chip.label}
                    <span className="text-[9px] font-semibold text-[var(--accent)] uppercase tracking-wide">Pro</span>
                  </span>
                )
              ))}
            </div>
          </div>
        )}
      </div>
      }
    </div>
  )
}
