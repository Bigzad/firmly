import Link from 'next/link'

const TALLY_FORM_ID = 'rj02Z2'

export const metadata = {
  title: 'Get early access — Firmly',
  description: 'Stop overthinking how to reply to clients. Join the waitlist for early access and free credits.',
}

export default function WaitlistPageB() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      <header className="border-b border-[var(--border)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-14 flex items-center">
          <Link href="/" className="font-display font-semibold text-lg text-[var(--text-primary)] hover:opacity-80 transition-opacity">
            Firmly
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-16">
        <div className="w-full max-w-lg">

          <h1 className="font-display font-semibold text-3xl sm:text-4xl text-[var(--text-primary)] leading-tight mb-4">
            Stop overthinking how to reply to clients.
          </h1>

          <p className="text-lg text-[var(--text-secondary)] leading-relaxed mb-8">
            No more rewriting messages or worrying how they&apos;ll react.
          </p>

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

          <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-8">
            Most freelancers lose time and confidence here.
          </p>

          <p className="text-sm font-medium text-[var(--text-primary)] mb-4">
            If you deal with clients regularly, this will save you time immediately.
          </p>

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
            <div className="rounded-[var(--radius)] border-2 border-dashed border-[var(--border)] px-5 py-6 text-center">
              <p className="text-sm text-[var(--text-tertiary)] mb-1 font-medium">Tally form goes here</p>
              <p className="text-xs text-[var(--text-tertiary)]">Replace TALLY_FORM_ID in <code className="bg-[var(--bg-subtle)] px-1 rounded">app/waitlist/b/page.tsx</code></p>
            </div>
          )}

          <p className="text-xs text-[var(--text-tertiary)] mt-4 text-center">
            Launching in a few days. No spam.
          </p>

        </div>
      </main>
    </div>
  )
}
