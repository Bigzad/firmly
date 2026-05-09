'use client'

import { useState, useEffect } from 'react'
import type { ClaudeOutputPayload, GenerateFormData, ToneVariant, FollowupFormData } from '@/lib/types'
import type { FollowupEntry } from '@/hooks/useFollowupReply'
import { VariantCard } from './VariantCard'
import { FollowupInput } from './FollowupInput'
import { FollowupResult } from './FollowupResult'

interface ResultsSectionProps {
  results: ClaudeOutputPayload
  formData: GenerateFormData
  isFallback?: boolean
  isPro?: boolean
  generationId?: string | null
  followupLoading?: boolean
  followupRestoring?: boolean
  followupEntries?: FollowupEntry[]
  followupError?: string | null
  onRegenerate?: (index: number, variantId: string, instruction: string, formData: GenerateFormData) => Promise<unknown>
  onCopyVariant?: (toneVariant: string, responseText: string) => void
  onFollowup?: (data: FollowupFormData) => Promise<void>
}

export function ResultsSection({
  results,
  formData,
  isFallback,
  isPro = false,
  generationId,
  followupLoading = false,
  followupRestoring = false,
  followupEntries = [],
  followupError,
  onRegenerate,
  onCopyVariant,
  onFollowup,
}: ResultsSectionProps) {
  const { scenario_classification: sc, variants, global_notes } = results
  const [collapsedVariants, setCollapsedVariants] = useState<Set<string>>(new Set())
  const [followupOpen, setFollowupOpen] = useState(false)
  const [collapsedEntries, setCollapsedEntries] = useState<Set<number>>(new Set())

  // Auto-open the section when entries arrive
  useEffect(() => {
    if (followupEntries.length > 0) setFollowupOpen(true)
  }, [followupEntries.length])

  const handleFollowupCopy = (index: number) => {
    setCollapsedEntries(prev => new Set([...prev, index]))
  }

  const toggleEntryCollapse = (index: number) => {
    setCollapsedEntries(prev => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  const lastEntry = followupEntries[followupEntries.length - 1]
  const nextParentId = lastEntry?.generationId ?? generationId
  const nextParentTone = lastEntry?.toneVariant ?? (
    formData.tone === 'assertive' ? 'boundary-setting'
      : formData.tone === 'balanced' ? 'firm'
      : formData.tone as ToneVariant
  )

  const handleVariantCopy = (toneVariant: string, responseText: string) => {
    setCollapsedVariants(new Set(variants.map(v => v.tone_variant).filter(t => t !== toneVariant)))
    onCopyVariant?.(toneVariant, responseText)
  }

  const handleToggleCollapse = (toneVariant: string) => {
    setCollapsedVariants(prev => {
      const next = new Set(prev)
      if (next.has(toneVariant)) next.delete(toneVariant)
      else next.add(toneVariant)
      return next
    })
  }

  return (
    <div className="space-y-5">
      {/* Scenario banner */}
      <div className="flex flex-wrap items-center gap-3 animate-fade-in">
        <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <span className="text-xs text-[var(--text-tertiary)] font-medium">Situation</span>
          <span className="text-xs font-semibold text-[var(--text-primary)]">{sc.primary_issue}</span>
        </div>
      </div>

      {/* Missing context warning */}
      {global_notes.missing_context_warning && (
        <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 animate-fade-in">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Add context like scope, payment status, deadlines, or relationship priority to make replies more precise.
          </p>
        </div>
      )}

      {/* Fallback warning */}
      {isFallback && (
        <div className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 animate-fade-in">
          <p className="text-sm text-[var(--text-secondary)]">
            These are safe fallback replies. For better results, try adding more context about the situation.
          </p>
        </div>
      )}

      {/* Variant cards */}
      <div className="space-y-4">
        {variants.map((variant, i) => (
          <VariantCard
            key={variant.tone_variant}
            variant={variant}
            variantId={variant.id}
            index={i}
            formData={formData}
            isPro={isPro}
            collapsed={collapsedVariants.has(variant.tone_variant)}
            onRegenerate={onRegenerate}
            onCopy={handleVariantCopy}
            onToggleCollapse={() => handleToggleCollapse(variant.tone_variant)}
            delay={i * 80}
          />
        ))}
      </div>

      {/* Follow-up section */}
      {generationId && onFollowup && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden animate-fade-in" style={{ boxShadow: 'var(--shadow-sm)' }}>
          {/* Collapsible header */}
          <button
            type="button"
            onClick={() => setFollowupOpen(o => !o)}
            className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-full bg-[var(--accent)]/10 flex items-center justify-center shrink-0">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Client replied back?</p>
                <p className="text-xs text-[var(--text-tertiary)] mt-0.5">
                  {followupRestoring
                    ? 'Loading conversation…'
                    : followupEntries.length > 0
                    ? `${followupEntries.length} follow-up${followupEntries.length > 1 ? 's' : ''} generated`
                    : 'Generate a follow-up that holds your position'}
                </p>
              </div>
            </div>
            <svg
              width="14" height="14" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              className="text-[var(--text-tertiary)] transition-transform duration-200 shrink-0"
              style={{ transform: followupOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {/* Thread body */}
          {followupOpen && (
            <div className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
              {/* Existing entries */}
              {followupEntries.map((entry, i) => {
                const isCollapsed = collapsedEntries.has(i)
                return (
                  <div key={i}>
                    {isCollapsed ? (
                      <button
                        type="button"
                        onClick={() => toggleEntryCollapse(i)}
                        className="w-full flex items-center justify-between px-5 py-3 text-left hover:bg-[var(--bg-subtle)] transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[var(--text-tertiary)]">Follow-up {i + 1}</span>
                          <span className="text-xs text-[var(--text-tertiary)] truncate max-w-xs">{entry.data.response_text.slice(0, 60)}…</span>
                        </div>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--text-tertiary)] shrink-0" style={{ transform: 'rotate(-90deg)' }}>
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>
                    ) : (
                      <div className="p-5 space-y-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-[var(--text-tertiary)]">Follow-up {i + 1}</span>
                          <button
                            type="button"
                            onClick={() => toggleEntryCollapse(i)}
                            className="text-xs text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-colors"
                          >
                            Collapse
                          </button>
                        </div>
                        <FollowupResult
                          data={entry.data}
                          toneVariant={entry.toneVariant}
                          onCopy={() => handleFollowupCopy(i)}
                        />
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Loading spinner */}
              {followupLoading && (
                <div className="px-5 py-4 flex items-center gap-2 text-xs text-[var(--text-tertiary)]">
                  <span className="inline-block w-3.5 h-3.5 border-2 border-[var(--border)] border-t-[var(--accent)] rounded-full animate-spin" />
                  Generating follow-up…
                </div>
              )}

              {/* Input — always shown at the bottom */}
              {!followupLoading && nextParentId && (
                <div className="p-5">
                  <FollowupInput
                    parentGenerationId={nextParentId}
                    defaultToneVariant={nextParentTone ?? 'firm'}
                    showToneSelector={followupEntries.length === 0}
                    defaultGoal={formData.goal}
                    defaultProfession={formData.profession}
                    defaultFactToggles={formData.fact_toggles}
                    onGenerate={onFollowup}
                    loading={followupLoading}
                    error={followupError}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
