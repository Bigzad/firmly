import Link from 'next/link'
import { ThemeToggle } from '@/components/ThemeToggle'

interface NavProps {
  credits?: number | null
  isAuthenticated?: boolean
  activeRoute?: string
}

export function Nav({ credits, isAuthenticated, activeRoute }: NavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-sm">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 font-display font-semibold text-lg text-[var(--text-primary)] hover:opacity-80 transition-opacity">
          Firmly
        </Link>

        {/* Nav links */}
        <nav className="hidden sm:flex items-center gap-1">
          {isAuthenticated && (
            <>
              {[
                { href: '/app', label: 'Generator' },
                { href: '/history', label: 'History' },
                { href: '/settings', label: 'Settings' },
              ].map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-sm transition-colors ${
                    activeRoute === href
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {label}
                </Link>
              ))}
            </>
          )}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {isAuthenticated && credits !== null && credits !== undefined && (
            <Link
              href="/pricing"
              className={`text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
                credits === 0
                  ? 'border-[var(--danger)] text-[var(--danger)] bg-[var(--danger-bg)]'
                  : 'border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              {credits} credit{credits !== 1 ? 's' : ''}
            </Link>
          )}

          <ThemeToggle />

          {isAuthenticated ? (
            <form action="/auth/signout" method="post">
              <button type="submit" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                Sign out
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/pricing" className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
                Pricing
              </Link>
              <Link
                href="/sign-in"
                className="text-sm font-medium bg-[var(--accent)] text-white px-3.5 py-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--accent-hover)] transition-colors"
                style={{ boxShadow: 'var(--shadow-sm)' }}
              >
                Sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
