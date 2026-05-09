'use client'

import type { FollowupSuccessResponse } from '@/lib/types'
import { CopyButton } from './CopyButton'
import { ComplianceFlagsDisplay } from './ComplianceFlags'

interface FollowupResultProps {
  data: FollowupSuccessResponse['data']
  toneVariant?: string
  onCopy?: () => void
}

const TONE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  diplomatic: { label: 'Diplomatic', color: 'var(--tone-diplomatic-color)', bg: 'var(--tone-diplomatic-bg)' },
  firm: { label: 'Firm', color: 'var(--tone-firm-color)', bg: 'var(--tone-firm-bg)' },
  'boundary-setting': { label: 'Boundary-setting', color: 'var(--tone-boundary-color)', bg: 'var(--tone-boundary-bg)' },
}

export function FollowupResult({ data, toneVariant = 'firm', onCopy }: FollowupResultProps) {
  const cfg = TONE_CONFIG[toneVariant] ?? TONE_CONFIG.firm

  return (
    <div
      className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden animate-fade-in"
      style={{ boxShadow: 'var(--shadow-sm)' }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]"
        style={{ background: cfg.bg }}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
            style={{ background: cfg.color, color: '#fff' }}
          >
            {cfg.label}
          </span>
          <span className="text-xs text-[var(--text-tertiary)]">Follow-up reply</span>
        </div>
        <CopyButton text={data.response_text} onCopy={onCopy} />
      </div>

      {/* Response text */}
      <div className="px-5 py-4">
        <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
          {data.response_text}
        </p>
      </div>

      {/* Stance summary */}
      {data.stance_summary && (
        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg-subtle)]">
          <p className="text-xs text-[var(--text-tertiary)]">
            <span className="font-semibold text-[var(--text-secondary)]">Maintaining: </span>
            {data.stance_summary}
          </p>
        </div>
      )}

      {/* Compliance flags */}
      <div className="px-5 pb-3 pt-2 border-t border-[var(--border)]">
        <ComplianceFlagsDisplay flags={data.compliance_flags} />
      </div>
    </div>
  )
}
