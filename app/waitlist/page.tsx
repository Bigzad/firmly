import Link from 'next/link'

// ─── Swap this ID once you create the form in Tally ───────────────────────────
// tally.so → New form → Share → Embed → copy the form ID from the URL
const TALLY_FORM_ID = 'rj02Z2'

export const metadata = {
  title: 'Get early access — Firmly',
  description: 'Handle difficult client messages without sounding rude or losing the deal. Join the waitlist for early access and free credits.',
}

export default function WaitlistPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      {/* Minimal nav — no distractions */}
      <header className="border-b border-[var(--border)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-14 flex items-center">
          <Link href="/" className="font-display font-semibold text-lg text-[var(--text-primary)] hover:opacity-80 transition-opacity">
            Firmly
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-16">
        <div className="w-full max-w-lg">

          {/* Title */}
          <h1 className="font-display font-semibold text-3xl sm:text-4xl text-[var(--text-primary)] leading-tight mb-4">
            Handle difficult client messages without sounding rude or losing the deal.
          </h1>

          {/* Subtext */}
          <p className="text-lg text-[var(--text-secondary)] leading-relaxed mb-8">
            Turn stressful conversations into clear, professional replies in seconds.
          </p>

          {/* Example — the most important part */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden mb-6" style={{ boxShadow: 'var(--shadow-md)' }}>
            <div className="px-5 py-3 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
              <span className="text-xs font-semibold text-[var(--text-tertiary)] uppercase tracking-wide">Example</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              <div className="px-5 py-4">
                <p className="text-xs font-medium text-[var(--text-tertiary)] uppercase tracking-wide mb-1.5">Client message</p>
                <p className="text-sm text-[var(--text-secondary)] italic leading-relaxed">
                  &quot;Can you just add this quickly? It won&apos;t take long.&quot;
                </p>
              </div>
              <div className="px-5 py-4">
                <p className="text-xs font-medium text-[var(--accent)] uppercase tracking-wide mb-1.5">Firmly reply</p>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  I&apos;m happy to help. To keep things structured, I&apos;ll treat this as additional scope and send a quick quote before proceeding.
                </p>
              </div>
            </div>
          </div>

          {/* Reinforcement line */}
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-8">
            This is where most freelancers struggle — being clear without damaging the relationship.
          </p>

          {/* Filter line above form */}
          <p className="text-sm font-medium text-[var(--text-primary)] mb-4">
            If you deal with clients regularly, this will save you time immediately.
          </p>

          {/* Tally embed */}
          {TALLY_FORM_ID !== 'rj02Z2' ? (
            <iframe
              src={`https://tally.so/embed/${TALLY_FORM_ID}?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1`}
              loading="lazy"
              width="100%"
              height="160"
              style={{ border: 'none' }}
              title="Waitlist signup"
            />
          ) : (
            // Placeholder shown until TALLY_FORM_ID is set
            <div className="rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] px-5 py-6 text-center">
              <p className="text-sm text-[var(--text-tertiary)] mb-1 font-medium">Tally form goes here</p>
              <p className="text-xs text-[var(--text-tertiary)]">Replace TALLY_FORM_ID in <code className="bg-[var(--bg-subtle)] px-1 rounded">app/waitlist/page.tsx</code> with your form ID</p>
            </div>
          )}

          {/* Trust line */}
          <p className="text-xs text-[var(--text-tertiary)] mt-4 text-center">
            Launching in a few days. No spam.
          </p>

        </div>
      </main>
    </div>
  )
}
