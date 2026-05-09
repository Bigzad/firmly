import Link from 'next/link'
import { Nav } from '@/components/Nav'
import { createClient } from '@/lib/supabase/server'

const HERO_CLIENT_MSG = 'Hey — quick one. Could you also do the email templates this week? They were always part of the plan, right?'

const HERO_VARIANTS = [
  {
    tone: 'Diplomatic',
    desc: 'Professional & considerate',
    bg: 'var(--tone-diplomatic-bg)',
    color: 'var(--tone-diplomatic-color)',
    body: "Happy to help here. To make sure I'm reading it right — the email templates weren't in the original brief we agreed to, so they'd sit outside this week's scope. I can put together a quick quote and timeline today.",
    recommended: false,
  },
  {
    tone: 'Firm',
    desc: 'Direct & clear',
    bg: 'var(--tone-firm-bg)',
    color: 'var(--tone-firm-color)',
    body: "The email templates aren't in the brief we agreed to, so they aren't in this week's deliverables. I can scope them as a small add-on — I'll send a quote today.",
    recommended: true,
  },
  {
    tone: 'Boundary-setting',
    desc: 'Clear & non-negotiable',
    bg: 'var(--tone-boundary-bg)',
    color: 'var(--tone-boundary-color)',
    body: "The email templates weren't in the brief, so they aren't part of this engagement. If you'd like to add them, I'll send a separate quote.",
    recommended: false,
  },
] as const

const EXAMPLES = [
  {
    label: 'Scope creep, mid-project',
    before: 'Sure, I can probably squeeze that in this week — should I just add it to the deliverables?',
    after: "Happy to add the email templates as a small follow-on — I'll send a quick quote today and we can start once it's approved.",
  },
  {
    label: 'Invoice 17 days overdue',
    before: "Hi! Just a friendly reminder about invoice #042. Hope it's not too much trouble — let me know if anything's holding it up!",
    after: "Following up on invoice #042. Could you confirm the status today? Project work pauses on overdue invoices, so I'd rather not stop on Friday's deliverables.",
  },
  {
    label: "Asked for 'just one more' free revision",
    before: "Of course, no problem at all! I'll get that done by tomorrow.",
    after: "The original quote includes the agreed rounds of revisions, and we're past those. Additional rounds need a separate quote. Want me to scope another round?",
  },
]

const VARIANT_BREAKDOWN = [
  { tone: 'Diplomatic', desc: 'Keeps the relationship warm, holds the line softly.', color: 'var(--tone-diplomatic-color)' },
  { tone: 'Firm', desc: 'States the position once, no apology, offers a concrete next step.', color: 'var(--tone-firm-color)' },
  { tone: 'Boundary-setting', desc: 'Closes the door cleanly. Used for repeat offenders or non-payment.', color: 'var(--tone-boundary-color)' },
]

export default async function LandingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="min-h-screen flex flex-col">
      <Nav isAuthenticated={Boolean(user)} />

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20 pb-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-10 lg:gap-12 items-center">
            {/* Left: copy */}
            <div className="animate-slide-up">
              <div className="inline-flex items-center gap-2 text-xs text-[var(--text-tertiary)] mb-5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--success)]" />
                Built for freelancers and agencies
              </div>

              <h1 className="font-display font-medium text-5xl sm:text-[3.5rem] text-[var(--text-primary)] leading-[1.05] tracking-tight mb-5">
                The easiest way to reply to{' '}
                <em className="not-italic font-display italic text-[var(--accent-warm)]">difficult</em>{' '}
                clients.
              </h1>

              <p className="text-lg text-[var(--text-secondary)] leading-relaxed max-w-md mb-7">
                Paste the message. Get a confident reply in seconds — diplomatic, firm, and boundary-setting, side by side. Pick the one that fits and send it.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={user ? '/app' : '/sign-in'}
                  className="px-7 py-3.5 rounded-[var(--radius)] bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] active:scale-[0.98] transition-all"
                  style={{ boxShadow: 'var(--shadow-md)' }}
                >
                  {user ? 'Open generator →' : 'Try it free →'}
                </Link>
                <Link
                  href="/pricing"
                  className="px-7 py-3.5 rounded-[var(--radius)] border border-[var(--border)] text-[var(--text-secondary)] font-medium hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
                >
                  See pricing
                </Link>
              </div>

              <p className="text-xs text-[var(--text-tertiary)] mt-4">
                10 free credits · No credit card · Works in Gmail, Slack, Upwork, LinkedIn
              </p>
            </div>

            {/* Right: live product demo */}
            <div className="animate-fade-in">
              <div
                className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden"
                style={{ boxShadow: 'var(--shadow-lg)' }}
              >
                {/* Client message header */}
                <div className="flex items-center justify-between px-5 py-3 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                  <span className="eyebrow">The client said</span>
                  <span className="text-[11px] text-[var(--text-tertiary)]">Tue 4:12pm · Slack</span>
                </div>
                <p className="px-5 py-4 text-sm text-[var(--text-primary)] leading-relaxed m-0">
                  {HERO_CLIENT_MSG}
                </p>

                {/* Three variant cards */}
                <div className="px-4 pb-4 flex flex-col gap-2.5">
                  {HERO_VARIANTS.map((v, i) => (
                    <div
                      key={v.tone}
                      className={`rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg-elevated)] overflow-hidden animate-slide-up stagger-${i + 1}`}
                      style={{ boxShadow: 'var(--shadow-sm)' }}
                    >
                      <div
                        className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)]"
                        style={{ background: v.bg }}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white"
                            style={{ background: v.color }}
                          >
                            {v.tone}
                          </span>
                          <span className="text-[11px] text-[var(--text-tertiary)]">{v.desc}</span>
                          {v.recommended && (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-tertiary)] border border-[var(--border)]">
                              Recommended
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="px-4 py-3 text-[13px] text-[var(--text-primary)] leading-relaxed m-0">
                        {v.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="border-t border-[var(--border)]" />

        {/* How it works */}
        <section className="bg-[var(--bg-subtle)] border-b border-[var(--border)]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
            <div className="mb-10">
              <p className="eyebrow mb-2">How it works</p>
              <h2 className="font-display font-medium text-3xl sm:text-[2rem] text-[var(--text-primary)] tracking-tight max-w-2xl">
                Three steps. About 20 seconds. No more rewriting the same message six times.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { step: '1', title: 'Paste the message', desc: "Drop in exactly what the client wrote. We don't store it — it's gone the moment we generate." },
                { step: '2', title: 'Pick your goal & tone', desc: 'Push back on scope, chase an invoice, decline politely. Tell us your goal so the reply lands the right way.' },
                { step: '3', title: 'Three replies, side by side', desc: 'Diplomatic, firm, and boundary-setting. Read them, copy the one that fits, send it. Done.' },
              ].map(item => (
                <div
                  key={item.step}
                  className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-6 flex flex-col gap-3"
                >
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-display font-semibold text-[13px]">
                    {item.step}
                  </span>
                  <h3 className="font-display font-medium text-[18px] text-[var(--text-primary)] tracking-tight m-0">{item.title}</h3>
                  <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed m-0">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Examples — before/after pattern */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <div className="mb-10">
            <p className="eyebrow mb-2">Real situations, real replies</p>
            <h2 className="font-display font-medium text-3xl sm:text-[2rem] text-[var(--text-primary)] tracking-tight max-w-2xl">
              The messages that used to ruin your afternoon.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {EXAMPLES.map((ex, i) => (
              <div
                key={i}
                className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-6 flex flex-col gap-4"
                style={{ boxShadow: 'var(--shadow-sm)' }}
              >
                <p className="eyebrow m-0">{ex.label}</p>

                <div className="pl-3.5 border-l-2 border-[var(--border-strong)]">
                  <p className="text-[11px] font-medium text-[var(--text-tertiary)] mb-1">What you almost typed</p>
                  <p className="text-[13.5px] text-[var(--text-secondary)] italic leading-relaxed m-0">{ex.before}</p>
                </div>

                <div className="pl-3.5 border-l-2" style={{ borderColor: 'var(--accent-warm)' }}>
                  <p className="text-[11px] font-medium mb-1" style={{ color: 'var(--accent-warm)' }}>What Firmly drafts</p>
                  <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed m-0">{ex.after}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Why three? */}
        <section className="bg-[var(--bg-subtle)] border-y border-[var(--border)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
              <div>
                <p className="eyebrow mb-2">Why three?</p>
                <h2 className="font-display font-medium text-[1.75rem] sm:text-[2rem] text-[var(--text-primary)] tracking-tight leading-snug mb-4">
                  You already know what you wish you could say. Firmly shows you what it actually sounds like.
                </h2>
                <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed m-0">
                  Most AI writing tools give you one polite-by-default reply. Firmly gives you three — calibrated across the spectrum of &ldquo;I want to keep this client&rdquo; to &ldquo;I will not be doing this.&rdquo; Read all three. The right one is usually obvious.
                </p>
              </div>
              <ul className="flex flex-col gap-3 list-none p-0 m-0">
                {VARIANT_BREAKDOWN.map(v => (
                  <li
                    key={v.tone}
                    className="flex gap-3.5 px-4 py-3.5 bg-[var(--bg-elevated)] border border-[var(--border)] rounded-[var(--radius)]"
                  >
                    <span
                      className="font-display font-semibold text-[13px] shrink-0"
                      style={{ color: v.color, minWidth: '110px' }}
                    >
                      {v.tone}
                    </span>
                    <span className="text-[13.5px] text-[var(--text-secondary)] leading-snug">{v.desc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Follow-up feature */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            <div>
              <span className="inline-block text-xs font-semibold uppercase tracking-wide text-[var(--accent)] mb-3">Follow-up replies</span>
              <h2 className="font-display font-semibold text-3xl text-[var(--text-primary)] mb-4">Client pushed back?<br />Hold your position.</h2>
              <p className="text-[var(--text-secondary)] leading-relaxed mb-5">
                When the client replies again, Firmly generates a follow-up that stays consistent with what you already said — no backtracking, no contradictions.
              </p>
              <ul className="space-y-3">
                {[
                  'Remembers the reply you sent',
                  'Maintains the same stance and tone',
                  'Never reopens what was already closed',
                ].map(point => (
                  <li key={point} className="flex items-center gap-2.5 text-sm text-[var(--text-secondary)]">
                    <span className="shrink-0 w-4 h-4 rounded-full bg-[var(--success-bg)] flex items-center justify-center">
                      <svg width="8" height="8" viewBox="0 0 16 16" fill="var(--success)">
                        <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                      </svg>
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              {/* Original reply */}
              <div className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] overflow-hidden" style={{ boxShadow: 'var(--shadow-sm)' }}>
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-tertiary)] uppercase tracking-wide">Your reply</span>
                </div>
                <p className="px-4 py-4 text-sm text-[var(--text-primary)] leading-relaxed">
                  A product page falls outside the current brief. Whether it&apos;s a quick build or not doesn&apos;t change that it&apos;s separate work. I&apos;ll put together a quote and revised timeline for your review.
                </p>
              </div>

              {/* Client pushback */}
              <div className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] overflow-hidden" style={{ boxShadow: 'var(--shadow-sm)' }}>
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                  <span className="text-xs font-semibold text-[var(--text-tertiary)] uppercase tracking-wide">Client replied</span>
                </div>
                <p className="px-4 py-4 text-sm text-[var(--text-secondary)] italic leading-relaxed">
                  &quot;Come on, it&apos;s literally one page. Can&apos;t you just squeeze it in?&quot;
                </p>
              </div>

              {/* Follow-up */}
              <div className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--accent)]/20 overflow-hidden" style={{ boxShadow: 'var(--shadow-sm)' }}>
                <div className="px-4 py-2.5 bg-[var(--accent)]/5 border-b border-[var(--accent)]/20 flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--accent)] uppercase tracking-wide">Firmly follow-up</span>
                </div>
                <p className="px-4 py-4 text-sm text-[var(--text-primary)] leading-relaxed">
                  The scope stays as agreed. The quote I&apos;m putting together will cover the product page as a separate item — I&apos;ll have it with you shortly.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="border-t border-[var(--border)]" />

        {/* Trust */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="font-display font-semibold text-3xl text-[var(--text-primary)] mb-6">Safe to send, every time</h2>
              <div className="space-y-5">
                {[
                  { title: 'No invented facts', desc: 'Firmly never adds pricing, dates, or terms you didn\'t provide. Every reply uses only what you shared.' },
                  { title: 'Compliance checking', desc: 'Each reply is checked for hallucinations. Any flags are shown clearly before you send.' },
                  { title: 'Your policies built in', desc: 'Set your revision and payment policies once. Firmly references them automatically when relevant.' },
                ].map(item => (
                  <div key={item.title} className="flex items-start gap-3">
                    <div className="shrink-0 w-5 h-5 rounded-full bg-[var(--success-bg)] flex items-center justify-center mt-0.5">
                      <svg width="10" height="10" viewBox="0 0 16 16" fill="var(--success)">
                        <path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0z"/>
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium text-sm text-[var(--text-primary)]">{item.title}</p>
                      <p className="text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[var(--bg-elevated)] rounded-[var(--radius-lg)] border border-[var(--border)] p-6" style={{ boxShadow: 'var(--shadow-md)' }}>
              <p className="text-xs font-semibold text-[var(--text-tertiary)] uppercase tracking-wide mb-4">Built for every freelancer</p>
              <div className="grid grid-cols-2 gap-2.5">
                {['Designers', 'Copywriters', 'Marketers', 'Developers', 'Consultants', 'Agencies'].map(role => (
                  <div key={role} className="flex items-center gap-2 px-3 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] text-sm text-[var(--text-secondary)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]/40" />
                    {role}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-[var(--border)]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20">
            <div
              className="text-center px-8 py-14 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)]"
              style={{ boxShadow: 'var(--shadow-md)' }}
            >
              <h2 className="font-display font-medium text-4xl sm:text-[2.25rem] text-[var(--text-primary)] tracking-tight mb-3">
                Stop losing afternoons to one bad message.
              </h2>
              <p className="text-base text-[var(--text-secondary)] max-w-md mx-auto mb-6 leading-relaxed">
                10 free credits on the house. No card, no commitment. Try it on the message that&apos;s been sitting in your inbox since Tuesday.
              </p>
              <Link
                href={user ? '/app' : '/sign-in'}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-[var(--radius)] bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] active:scale-[0.98] transition-all"
                style={{ boxShadow: 'var(--shadow-md)' }}
              >
                {user ? 'Open generator →' : 'Try Firmly free →'}
              </Link>
              <p className="text-xs text-[var(--text-tertiary)] mt-4">Then $19.99/mo for 40 replies. Cancel anytime.</p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-[var(--border)]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="font-display font-semibold text-[var(--text-primary)]">Firmly</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[var(--text-tertiary)]">
              <Link href="/pricing" className="hover:text-[var(--text-secondary)] transition-colors">Pricing</Link>
              <Link href="/faq" className="hover:text-[var(--text-secondary)] transition-colors">FAQ</Link>
              <Link href="/contact" className="hover:text-[var(--text-secondary)] transition-colors">Contact</Link>
              <Link href="/legal/terms" className="hover:text-[var(--text-secondary)] transition-colors">Terms</Link>
              <Link href="/legal/privacy" className="hover:text-[var(--text-secondary)] transition-colors">Privacy</Link>
              <Link href="/legal/refunds" className="hover:text-[var(--text-secondary)] transition-colors">Refunds</Link>
              <span>© {new Date().getFullYear()}</span>
            </div>
          </div>
        </footer>
      </main>
    </div>
  )
}
