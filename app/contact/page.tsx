'use client'

import { useState } from 'react'
import { Nav } from '@/components/Nav'

const SUBJECTS = [
  'General inquiry',
  'Billing issue',
  'Bug report',
  'Feature request',
  'Data or privacy request',
  'Other',
]

export default function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Something went wrong. Please try again.')
      } else {
        setSuccess(true)
      }
    } catch {
      setError('Failed to send your message. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const canSubmit = name.trim() && email.trim() && subject && message.trim().length >= 10

  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-14">
        <header className="mb-10">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)] mb-2">Support</p>
          <h1 className="font-display font-semibold text-4xl text-[var(--text-primary)] mb-3">Get in touch</h1>
          <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
            We typically respond within one business day. For billing issues, please include the email address on your account.
          </p>
        </header>

        {success ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--success)]/20 bg-[var(--success-bg)] px-6 py-8 text-center" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <div className="w-10 h-10 rounded-full bg-[var(--success)]/10 flex items-center justify-center mx-auto mb-4">
              <svg width="18" height="18" viewBox="0 0 16 16" fill="var(--success)">
                <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
              </svg>
            </div>
            <p className="font-semibold text-[var(--text-primary)] mb-1">Message sent</p>
            <p className="text-sm text-[var(--text-secondary)]">Thanks for reaching out. We&apos;ll get back to you within one business day.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Field label="Your name" required>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Jane Smith"
                  required
                  className="firmly-input"
                />
              </Field>
              <Field label="Email address" required>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="jane@example.com"
                  required
                  className="firmly-input"
                />
              </Field>
            </div>

            <Field label="Subject" required>
              <select
                value={subject}
                onChange={e => setSubject(e.target.value)}
                required
                className="firmly-input"
              >
                <option value="" disabled>Select a topic…</option>
                {SUBJECTS.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>

            <Field label="Message" required>
              <textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Describe your question or issue in as much detail as you can…"
                required
                rows={6}
                className="firmly-input resize-none"
              />
              <p className="text-xs text-[var(--text-tertiary)] mt-1.5">{message.length} characters</p>
            </Field>

            {error && (
              <div className="rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger)]/20 px-4 py-3">
                <p className="text-sm text-[var(--danger)]">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit || loading}
              className="w-full flex items-center justify-center gap-2 rounded-[var(--radius)] bg-[var(--accent)] text-white font-medium py-3 text-sm hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ boxShadow: 'var(--shadow-md)' }}
            >
              {loading ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Sending…
                </>
              ) : (
                'Send message'
              )}
            </button>
          </form>
        )}

        <div className="mt-10 pt-8 border-t border-[var(--border)]">
          <p className="text-xs text-[var(--text-tertiary)] mb-3 uppercase tracking-wide font-semibold">Other ways to reach us</p>
          <p className="text-sm text-[var(--text-secondary)]">
            You can also email us directly at{' '}
            <a href="mailto:support@firmly.so" className="text-[var(--accent)] underline underline-offset-2">support@firmly.so</a>.
          </p>
          <p className="text-sm text-[var(--text-secondary)] mt-2">
            Looking for answers? Check our{' '}
            <a href="/faq" className="text-[var(--accent)] underline underline-offset-2">FAQ page</a>{' '}
            — it covers credits, billing, how the AI works, and more.
          </p>
        </div>
      </main>

      <footer className="border-t border-[var(--border)] mt-10">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap gap-4 text-sm text-[var(--text-tertiary)]">
          <a href="/legal/terms" className="hover:text-[var(--text-secondary)] transition-colors">Terms of Service</a>
          <a href="/legal/privacy" className="hover:text-[var(--text-secondary)] transition-colors">Privacy Policy</a>
          <a href="/legal/refunds" className="hover:text-[var(--text-secondary)] transition-colors">Refund Policy</a>
          <a href="/faq" className="hover:text-[var(--text-secondary)] transition-colors">FAQ</a>
        </div>
      </footer>
    </div>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-[var(--text-primary)]">
        {label}{required && <span className="text-[var(--danger)] ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}
