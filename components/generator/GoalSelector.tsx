'use client'

import { GOALS } from '@/lib/constants'
import type { GoalId } from '@/lib/types'

interface GoalSelectorProps {
  value: GoalId | null
  onChange: (goal: GoalId) => void
}

export function GoalSelector({ value, onChange }: GoalSelectorProps) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-[var(--text-primary)]">
        What do you want to achieve? <span className="text-[var(--danger)]">*</span>
      </label>
      <div className="flex flex-wrap gap-2">
        {GOALS.map(goal => (
          <button
            key={goal.id}
            type="button"
            onClick={() => onChange(goal.id)}
            title={goal.description}
            className={`
              inline-flex items-center px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all duration-150
              ${value === goal.id
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }
            `}
            style={{ boxShadow: value === goal.id ? '0 0 0 3px rgba(27,58,92,0.12)' : undefined }}
          >
            {goal.label}
          </button>
        ))}
      </div>
      {value && (
        <p className="text-xs text-[var(--text-tertiary)] animate-fade-in">
          {GOALS.find(g => g.id === value)?.description}
        </p>
      )}
    </div>
  )
}
