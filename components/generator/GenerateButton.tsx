'use client'

interface GenerateButtonProps {
  onClick: () => void
  loading: boolean
  disabled: boolean
  credits?: number | null
  isAuthenticated?: boolean
}

export function GenerateButton({ onClick, loading, disabled, credits, isAuthenticated }: GenerateButtonProps) {
  const hasCredits = credits === null || credits === undefined || credits > 0
  const isDisabled = disabled || loading || !hasCredits

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onClick}
        disabled={isDisabled}
        className={`
          w-full flex items-center justify-center gap-2.5 rounded-[var(--radius)] py-3.5 px-6 font-medium text-sm transition-all duration-200
          ${isDisabled
            ? 'bg-[var(--bg-muted)] text-[var(--text-tertiary)] cursor-not-allowed'
            : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]'
          }
        `}
        style={{ boxShadow: isDisabled ? 'none' : 'var(--shadow-md)' }}
      >
        {loading ? (
          <>
            <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
            </svg>
            Generating replies…
          </>
        ) : (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
            Generate replies
          </>
        )}
      </button>

      {isAuthenticated && credits !== null && credits !== undefined && (
        <p className="text-center text-xs text-[var(--text-tertiary)]">
          {credits > 3 ? (
            <>{credits} credit{credits !== 1 ? 's' : ''} remaining · 1 credit per generation</>
          ) : credits > 0 ? (
            <span className="text-[var(--warning)] font-medium">{credits} {credits === 1 ? 'reply' : 'replies'} left — most users upgrade here to avoid handling this manually.</span>
          ) : (
            <span className="text-[var(--danger)]">No credits remaining — <a href="/pricing" className="underline">upgrade to continue</a></span>
          )}
        </p>
      )}

      {!isAuthenticated && (
        <p className="text-center text-xs text-[var(--text-tertiary)]">
          Free to try · <a href="/sign-in" className="underline hover:text-[var(--text-secondary)]">Sign in</a> to save your replies
        </p>
      )}
    </div>
  )
}
