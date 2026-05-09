'use client'

import { cn } from '@/lib/utils'

interface ChipProps {
  label: string
  selected?: boolean
  onClick?: () => void
  variant?: 'default' | 'warning' | 'danger' | 'success'
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
}

export function Chip({ label, selected, onClick, variant = 'default', size = 'md', disabled, className }: ChipProps) {
  const base = 'inline-flex items-center font-medium transition-all duration-150 cursor-pointer select-none border'
  const sizes = { sm: 'px-3 py-1 text-xs rounded-full', md: 'px-4 py-1.5 text-sm rounded-full' }

  const styles = {
    default: selected
      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
    warning: selected
      ? 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning)]'
      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--warning)] hover:text-[var(--warning)]',
    danger: selected
      ? 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger)]'
      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--danger)] hover:text-[var(--danger)]',
    success: selected
      ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success)]'
      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--success)] hover:text-[var(--success)]',
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(base, sizes[size], styles[variant], disabled && 'opacity-40 cursor-not-allowed', className)}
    >
      {label}
    </button>
  )
}
