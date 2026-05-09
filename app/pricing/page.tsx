import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/Nav'
import { PLANS } from '@/lib/constants'
import { CheckoutButton } from './CheckoutButton'
import Link from 'next/link'

export default async function PricingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: sub } = user
    ? await supabase.from('subscriptions').select('plan, credits_remaining, stripe_subscription_id').eq('id', user.id).single()
    : { data: null }

  const currentPlan = sub?.plan ?? null

  return (
    <div className="min-h-screen flex flex-col">
      <Nav isAuthenticated={Boolean(user)} activeRoute="/pricing" />

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-16">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="font-display font-semibold text-4xl text-[var(--text-primary)] mb-3">
            Simple, transparent pricing
          </h1>
          <p className="text-lg text-[var(--text-secondary)] max-w-lg mx-auto">
            Monthly plans. Cancel any time.
          </p>
        </div>

        {/* Plans */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PLANS.map(plan => {
            const isCurrent = sub?.plan === plan.id
            const isPopular = plan.id === 'pro'

            return (
              <div
                key={plan.id}
                className={`relative bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border p-7 space-y-5 ${isPopular ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`}
                style={{ boxShadow: isPopular ? 'var(--shadow-lg)' : 'var(--shadow-sm)' }}
              >
                {isPopular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <span className="bg-[var(--accent)] text-white text-xs font-semibold px-3 py-1 rounded-full">
                      Most popular
                    </span>
                  </div>
                )}

                <div>
                  <h2 className="font-semibold text-lg text-[var(--text-primary)]">{plan.name}</h2>
                  <div className="mt-1 flex items-baseline gap-1">
                    {plan.price === 0 ? (
                      <span className="text-3xl font-bold text-[var(--text-primary)]">Free</span>
                    ) : (
                      <>
                        <span className="text-3xl font-bold text-[var(--text-primary)]">${plan.price}</span>
                        <span className="text-sm text-[var(--text-tertiary)]">/month</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-[var(--bg-subtle)] rounded-[var(--radius)] px-4 py-3">
                  <span className="text-2xl font-bold text-[var(--text-primary)]">{plan.credits}</span>
                  <span className="text-sm text-[var(--text-secondary)]">
                    credits{plan.interval ? ' / month' : ' to start'}
                  </span>
                </div>

                <ul className="space-y-2">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
                      <svg className="shrink-0 mt-0.5 text-[var(--success)]" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <div className="w-full py-2.5 rounded-[var(--radius)] bg-[var(--success-bg)] text-[var(--success)] text-sm font-medium text-center border border-[var(--success)]/20">
                    Current plan
                  </div>
                ) : plan.id === 'free' ? (
                  user ? (
                    <Link href="/app" className="block w-full py-2.5 rounded-[var(--radius)] border border-[var(--border)] text-[var(--text-secondary)] text-sm font-medium text-center hover:border-[var(--border-strong)] transition-colors">
                      Go to app
                    </Link>
                  ) : (
                    <Link href="/sign-in" className="block w-full py-2.5 rounded-[var(--radius)] border border-[var(--border)] text-[var(--text-secondary)] text-sm font-medium text-center hover:border-[var(--border-strong)] transition-colors">
                      Get started free
                    </Link>
                  )
                ) : (
                  <CheckoutButton planId={plan.id} userId={user?.id} currentPlan={currentPlan} />
                )}
              </div>
            )
          })}
        </div>

        {/* FAQ */}
        <div className="mt-16 max-w-2xl mx-auto space-y-6">
          <h2 className="font-display font-semibold text-xl text-[var(--text-primary)] text-center">Questions</h2>

          {[
            { q: 'What is a credit?', a: '1 credit = 1 generation (3 reply variants) or 1 refinement. Credits reset monthly on paid plans.' },
            { q: 'Do unused credits roll over?', a: 'No. Credits reset at the start of each billing cycle. Use them or lose them.' },
            { q: 'Can I cancel anytime?', a: 'Yes. Cancel from your account settings. You keep access until the end of the billing period.' },
            { q: 'What happens when I run out of credits?', a: 'Generations are paused until your credits reset next month, or you upgrade your plan.' },
          ].map(item => (
            <div key={item.q} className="bg-[var(--bg-elevated)] rounded-[var(--radius)] border border-[var(--border)] px-5 py-4">
              <p className="font-medium text-sm text-[var(--text-primary)] mb-1">{item.q}</p>
              <p className="text-sm text-[var(--text-secondary)]">{item.a}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
