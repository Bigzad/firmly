import { Nav } from '@/components/Nav'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'Refund Policy — Firmly',
  description: 'Refund Policy for Firmly.',
}

export default async function RefundsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="min-h-screen flex flex-col">
      <Nav isAuthenticated={Boolean(user)} />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-14">
        <header className="mb-10">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)] mb-2">Legal</p>
          <h1 className="font-display font-semibold text-4xl text-[var(--text-primary)] mb-3">Refund Policy</h1>
          <p className="text-sm text-[var(--text-tertiary)]">Last updated: April 26, 2026</p>
        </header>

        <div className="space-y-8 text-sm text-[var(--text-secondary)] leading-relaxed [&_a]:text-[var(--accent)] [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-[var(--text-primary)] [&_strong]:font-medium">

          {/* Summary callout */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] px-5 py-4" style={{ boxShadow: 'var(--shadow-sm)' }}>
            <p className="font-semibold text-[var(--text-primary)] mb-1">The short version</p>
            <p>All purchases on Firmly — subscriptions and credits — are non-refundable. You can cancel at any time to stop future charges, but we do not issue refunds for the current billing period or unused credits.</p>
          </div>

          <Section title="No Refunds">
            <p>We do not offer refunds for any paid plans, credit purchases, or subscription fees, whether for full months, partial months, or unused credits. This applies to all plan tiers — Starter and Pro.</p>
            <p>Because credits are consumed immediately upon each generation, and because the underlying AI infrastructure costs are incurred the moment you use the Service, we are unable to reverse charges once they have been processed.</p>
            <p>By subscribing to a paid plan, you acknowledge and accept this policy.</p>
          </Section>

          <Section title="Cancellation">
            <p>You may cancel your subscription at any time from your account Settings page. Cancellation takes effect at the end of your current billing cycle — your access and remaining credits continue until that date. You will not be charged again after cancellation.</p>
            <p>Cancelling does not delete your account or your generation history. You can resubscribe at any time.</p>
          </Section>

          <Section title="Billing Errors">
            <p>If you believe you were charged in error — for example, charged twice for the same period, charged after a confirmed cancellation, or charged an incorrect amount — please contact us within 14 days of the charge at <a href="mailto:support@firmly.so">support@firmly.so</a> or via our <a href="/contact">contact form</a>.</p>
            <p>We will investigate promptly and, where a billing error is confirmed, issue a correction or refund as appropriate. Billing errors are the only exception to our no-refund policy.</p>
          </Section>

          <Section title="Plan Changes">
            <p>If you upgrade from Starter to Pro mid-cycle, your credit balance is topped up by the difference between the two plans. You are charged the prorated amount for the remainder of your billing cycle, and your full Pro allowance applies from the next renewal. No refund is issued for the unused portion of your Starter plan.</p>
            <p>Downgrades take effect at the next billing renewal. You retain your current plan credits and access until the end of the current cycle.</p>
          </Section>

          <Section title="Free Credits">
            <p>The 10 credits issued on sign-up are complimentary and have no monetary value. They cannot be exchanged for cash, refunded, or transferred to another account.</p>
          </Section>

          <Section title="Contact Us">
            <p>If you have questions about a charge or believe a billing error has occurred, reach out to us at <a href="mailto:support@firmly.so">support@firmly.so</a> or through our <a href="/contact">contact form</a>. Please include the email address associated with your account and the date of the charge in question.</p>
          </Section>
        </div>
      </main>

      <footer className="border-t border-[var(--border)] mt-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap gap-4 text-sm text-[var(--text-tertiary)]">
          <a href="/legal/terms" className="hover:text-[var(--text-secondary)] transition-colors">Terms of Service</a>
          <a href="/legal/privacy" className="hover:text-[var(--text-secondary)] transition-colors">Privacy Policy</a>
          <a href="/faq" className="hover:text-[var(--text-secondary)] transition-colors">FAQ</a>
          <a href="/contact" className="hover:text-[var(--text-secondary)] transition-colors">Contact</a>
        </div>
      </footer>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display font-semibold text-lg text-[var(--text-primary)] mb-3">{title}</h2>
      <div className="space-y-3">
        {children}
      </div>
    </section>
  )
}
