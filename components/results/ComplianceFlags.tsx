import type { ComplianceFlags } from '@/lib/types'

interface ComplianceFlagsProps {
  flags: ComplianceFlags
}

const FLAG_LABELS: Record<keyof ComplianceFlags, string> = {
  invented_facts_detected: 'Invented facts',
  legal_escalation_present: 'Legal escalation',
  pricing_or_numbers_added: 'Numbers added',
  timeline_added: 'Timeline added',
  contract_claim_added: 'Contract claim',
}

export function ComplianceFlagsDisplay({ flags }: ComplianceFlagsProps) {
  const activeFlags = (Object.keys(flags) as (keyof ComplianceFlags)[]).filter(k => flags[k])

  if (activeFlags.length === 0) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[var(--success)]">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor">
            <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"/>
          </svg>
        </span>
        <span className="text-[10px] text-[var(--success)] font-medium">Safe to send</span>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {activeFlags.map(flag => (
        <span
          key={flag}
          className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--danger-bg)] text-[var(--danger)] text-[10px] font-medium border border-[var(--danger)]/20"
        >
          ⚠ {FLAG_LABELS[flag]}
        </span>
      ))}
    </div>
  )
}
