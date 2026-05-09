'use client'

import { useState } from 'react'
import { Nav } from '@/components/Nav'

export default function FAQPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Nav />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-14">
        <header className="mb-10">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)] mb-2">Support</p>
          <h1 className="font-display font-semibold text-4xl text-[var(--text-primary)] mb-3">Frequently asked questions</h1>
          <p className="text-[var(--text-secondary)] text-sm leading-relaxed">
            Everything you need to know about Firmly. Can&apos;t find what you&apos;re looking for?{' '}
            <a href="/contact" className="text-[var(--accent)] underline underline-offset-2">Contact us</a>.
          </p>
        </header>

        <div className="space-y-10">
          <FAQCategory title="Getting Started">
            <FAQItem question="What is Firmly?">
              Firmly is an AI-powered writing tool that helps freelancers and agencies reply to difficult client messages — things like scope creep requests, late payments, extra revision demands, or awkward pushback. You paste the client&apos;s message, choose your goal (e.g. &quot;enforce scope boundary&quot; or &quot;request payment&quot;), and Firmly generates three ready-to-send reply variants: Diplomatic, Firm, and Boundary-setting. You pick the one that fits, copy it, and send.
            </FAQItem>
            <FAQItem question="Who is Firmly for?">
              Firmly is built for independent professionals and small agencies — designers, copywriters, marketers, developers, consultants, and anyone else who regularly communicates with clients. If you&apos;ve ever stared at a client message for 20 minutes trying to figure out how to say no without losing the relationship, Firmly is for you.
            </FAQItem>
            <FAQItem question="Do I need to know anything about AI to use it?">
              No. Firmly is built to be used without any AI knowledge. You paste a message, choose a goal from a list of plain-English options, and get replies. There&apos;s no prompt writing, no model selection, and no technical setup. It just works.
            </FAQItem>
            <FAQItem question="How do I get started?">
              Sign up for a free account at firmly.so — no credit card required. You&apos;ll receive 10 free credits on sign-up, which you can use immediately. Each generation (3 reply variants) uses 1 credit. Once you&apos;ve used your free credits, you can subscribe to a paid plan to continue.
            </FAQItem>
            <FAQItem question="Do I need to set up a profile?">
              You&apos;ll be prompted to complete a short onboarding step after signing up — it asks for your profession and optionally your revision policy and payment terms. These are used to make replies more relevant and accurate. For example, if you set a &quot;2 revision rounds included&quot; policy, Firmly will reference that automatically when you handle a revision dispute. You can update these settings at any time from the Settings page.
            </FAQItem>
          </FAQCategory>

          <FAQCategory title="How It Works">
            <FAQItem question="What are the 8 goals I can choose from?">
              The goals are designed to cover the most common difficult client scenarios:
              <ol className="mt-2 ml-5 space-y-1 list-decimal">
                <li><strong>Enforce scope boundary</strong> — something was requested outside the agreed brief</li>
                <li><strong>Request payment</strong> — invoice is overdue or payment needs following up</li>
                <li><strong>Handle revision dispute</strong> — client wants more rounds than included</li>
                <li><strong>Set expectations clearly</strong> — timeline, process, or deliverables need clarifying</li>
                <li><strong>Decline politely</strong> — you can&apos;t or don&apos;t want to take on the request</li>
                <li><strong>Deescalate tension</strong> — the client is frustrated or the tone has turned hostile</li>
                <li><strong>End the project</strong> — you need to close out the engagement</li>
                <li><strong>Ask for clarification</strong> — the request is unclear and you need more detail</li>
              </ol>
            </FAQItem>
            <FAQItem question="What's the difference between the three tone variants?">
              <p><strong>Diplomatic</strong> — warm and professional, but clear. It acknowledges the client&apos;s request without endorsing it, and states your position without being cold. Good for situations where the relationship matters and tension is low.</p>
              <p className="mt-2"><strong>Firm</strong> — direct and unambiguous. No hedging, no softening. States your position plainly and ends with a concrete next step. Use this when diplomacy hasn&apos;t worked or when clarity is more important than warmth.</p>
              <p className="mt-2"><strong>Boundary-setting</strong> — shorter and more decisive than Firm. The boundary is stated as final, not as a suggestion. No warm opener, no &quot;I understand.&quot; Use this for repeat offenders, escalating situations, or when you need the client to have zero ambiguity about what will or won&apos;t happen.</p>
            </FAQItem>
            <FAQItem question="What are fact toggles?">
              Fact toggles are optional signals that tell Firmly about relevant context without you having to write it out. For example, toggling &quot;payment overdue&quot; tells the AI the invoice has already passed its due date, which affects how a payment reply is framed. Toggles include things like: outside scope, revisions used up, payment overdue, timeline affected, keep relationship, and repeat offender. You only toggle what&apos;s true — Firmly never invents facts.
            </FAQItem>
            <FAQItem question="Can I add specific instructions or things to avoid?">
              Yes. The generator supports optional &quot;must include&quot; and &quot;must avoid&quot; fields, as well as a custom detail field where you can add specific context — like a project name, a dollar amount, or a specific condition. These are passed directly to the AI and respected in the output.
            </FAQItem>
            <FAQItem question="How does the smart auto-detection work?">
              As you type a client message, Firmly analyses it in the background and suggests the most relevant goal and toggles automatically. For example, if the message contains a phrase like &quot;can you also add...&quot;, it will suggest the &quot;enforce scope boundary&quot; goal. These are suggestions only — you can override any of them before generating.
            </FAQItem>
            <FAQItem question="Will my results be saved?">
              Yes. Your most recent generation is saved locally in your browser so it persists if you refresh the page. Your full generation history is also stored in your account and accessible from the History page. Follow-up reply chains are stored in the database and linked to the original generation, so the full conversation context is available when you come back.
            </FAQItem>
          </FAQCategory>

          <FAQCategory title="Follow-Up Replies">
            <FAQItem question="What is the follow-up feature?">
              After you generate replies and send one to your client, they might reply again — pushing back, asking questions, or escalating. The follow-up feature lets you generate a single context-aware reply that continues the conversation while maintaining the exact position you took in your original reply. It never backtracks, reopens settled points, or contradicts what you already said.
            </FAQItem>
            <FAQItem question="How does it know what I already said?">
              When you use follow-up, Firmly fetches the text of the specific reply you sent directly from the database — it doesn&apos;t rely on what&apos;s in your clipboard or what you remember. This means the AI always has the accurate, unmodified version of your previous reply as context. You can&apos;t accidentally pass it a different version.
            </FAQItem>
            <FAQItem question="Can I generate multiple follow-ups in a chain?">
              Yes. You can generate as many follow-up replies as needed. Each one is aware of the full conversation chain — the original reply and every follow-up before it. The tone stays consistent throughout the chain, and the AI will not reopen or soften positions that were already stated.
            </FAQItem>
            <FAQItem question="Does the follow-up cost a credit?">
              Yes. Each follow-up generation costs 1 credit, the same as an initial generation. If the AI service fails after your credit has been deducted, the credit is automatically refunded to your balance.
            </FAQItem>
            <FAQItem question="What if I sent the Diplomatic reply but the client is now being aggressive?">
              You can change the tone selector in the follow-up input. Even if your original reply was Diplomatic, you can select Firm or Boundary-setting for the follow-up. Firmly will maintain consistency with your stated position but adjust the register to match the escalation.
            </FAQItem>
          </FAQCategory>

          <FAQCategory title="Credits and Plans">
            <FAQItem question="How do credits work?">
              Credits are the unit of usage on Firmly. One credit is consumed each time you generate a set of 3 reply variants. One credit is also consumed when you regenerate a single variant or generate a follow-up reply. Credits reset at the start of each billing cycle and do not carry over to the next month.
            </FAQItem>
            <FAQItem question="What plans are available?">
              <p><strong>Free:</strong> 10 credits on sign-up. No recurring charge. Good for trying the product.</p>
              <p className="mt-2"><strong>Starter:</strong> A monthly subscription with a generous credit allowance. Designed for freelancers who handle client communication regularly.</p>
              <p className="mt-2"><strong>Pro:</strong> A higher monthly credit allowance with priority access to new features. Designed for agencies or high-volume users. See the <a href="/pricing">pricing page</a> for current credit amounts and costs.</p>
            </FAQItem>
            <FAQItem question="What happens when I run out of credits?">
              The generate button will be disabled and you&apos;ll see a prompt to upgrade your plan. Your existing generation history and follow-up chains remain accessible — you just can&apos;t generate new replies until credits are available. Upgrading or waiting for the next billing cycle restores your access.
            </FAQItem>
            <FAQItem question="Can I upgrade mid-cycle?">
              Yes. When you upgrade from Starter to Pro mid-cycle, your credit balance is immediately topped up by the difference between the two plans (e.g. if Pro gives 110 more credits per month than Starter, you receive 110 credits right away). You&apos;re charged the prorated amount for the rest of the billing period, and your full Pro credit allowance applies from the next renewal date.
            </FAQItem>
            <FAQItem question="What happens if I cancel my subscription?">
              Your subscription remains active and your credits remain available until the end of the current billing period. After that, your plan reverts to Free (no monthly charge, but no new credits). Your history and account data are preserved. You can resubscribe at any time. See our <a href="/legal/refunds">Refund Policy</a> for details on what happens to unused credits.
            </FAQItem>
          </FAQCategory>

          <FAQCategory title="The AI and Output Quality">
            <FAQItem question="Will the AI invent facts I didn't provide?">
              Firmly is specifically designed to prevent this. The AI is instructed to use only the facts you explicitly provide — it will never add pricing, deadlines, contract terms, or agreements you didn&apos;t mention. Each reply also runs through a compliance check that flags potential hallucinations. If a flag is detected, it is shown to you before you copy the reply.
            </FAQItem>
            <FAQItem question="What if the reply sounds too cold or too soft?">
              Try a different tone variant — each one occupies a genuinely different register. If you&apos;re not happy with any of the three, you can regenerate a specific variant with an instruction (e.g. &quot;make this warmer&quot; or &quot;make the boundary clearer in the opening sentence&quot;). Regenerating a single variant costs 1 credit.
            </FAQItem>
            <FAQItem question="What AI model powers Firmly?">
              Firmly uses Anthropic&apos;s Claude. The specific model version is managed by us and may be updated over time to improve output quality. You don&apos;t need to manage model selection — we handle that to ensure the best results.
            </FAQItem>
            <FAQItem question="Can the AI understand industry-specific language?">
              Yes. Firmly adjusts its vocabulary based on your profession setting. A designer will get replies that reference revisions, source files, and design briefs. A copywriter will get references to rounds, briefs, and messaging. A marketer will get language around campaigns, deliverables, and performance. You set your profession during onboarding and can update it in Settings.
            </FAQItem>
            <FAQItem question="What if I get a fallback reply?">
              In rare cases where the AI output doesn&apos;t meet Firmly&apos;s quality standards, you may receive a safe fallback reply instead. This is a pre-written template that holds your position without inventing any facts. It&apos;s conservative by design. If you receive a fallback, adding more context to your message and regenerating usually produces a much better result. Fallback generations still consume a credit.
            </FAQItem>
            <FAQItem question="Are the replies legally safe to send?">
              Firmly generates professional communication — not legal advice. The replies are designed to be clear, professional, and factually conservative. They will never add legal claims, contract references, or threats that you didn&apos;t provide. However, if your situation involves a genuine legal dispute, we recommend consulting a legal professional rather than relying solely on AI-generated text.
            </FAQItem>
          </FAQCategory>

          <FAQCategory title="Privacy and Data">
            <FAQItem question="Is my client's message stored?">
              Yes. The content you paste into Firmly is stored in our database to power features like history and follow-up context. We do not share this data with other users. It is processed by Anthropic&apos;s API to generate replies — Anthropic&apos;s API terms prohibit them from training models on API-submitted content by default. See our <a href="/legal/privacy">Privacy Policy</a> for full details.
            </FAQItem>
            <FAQItem question="Can I delete my history?">
              Individual generation entries cannot be deleted from the UI at this time, but you can delete your entire account and all associated data from the Settings page. If you need specific entries removed, contact us at <a href="mailto:support@firmly.so">support@firmly.so</a>.
            </FAQItem>
            <FAQItem question="Is my data used to train AI models?">
              No. We do not use your input content to train AI models. Anthropic&apos;s API terms include a prohibition on using API-submitted data for training purposes by default. See our <a href="/legal/privacy">Privacy Policy</a> for more detail.
            </FAQItem>
            <FAQItem question="Is the Service GDPR compliant?">
              We take data privacy seriously and implement appropriate safeguards, including data minimisation, user rights (access, deletion, portability), and controls over third-party sub-processors. If you have a specific GDPR query or a data subject request, contact us at <a href="mailto:support@firmly.so">support@firmly.so</a>.
            </FAQItem>
          </FAQCategory>

          <FAQCategory title="Billing and Account">
            <FAQItem question="What payment methods are accepted?">
              All major credit and debit cards (Visa, Mastercard, American Express) via Stripe. We do not accept PayPal, bank transfers, or cryptocurrency at this time.
            </FAQItem>
            <FAQItem question="Can I get a refund?">
              We do not offer refunds on subscriptions or credits. All purchases are final. The exception is confirmed billing errors — if you were charged incorrectly, contact us within 14 days and we will investigate and correct it. See our <a href="/legal/refunds">Refund Policy</a> for full details.
            </FAQItem>
            <FAQItem question="My payment failed — what happens?">
              If a subscription payment fails, Stripe will retry the charge automatically over several days. If all retries fail, your subscription will be paused and a warning will appear in the app. You can update your payment method at any time from the Settings page to restore access. Credits are not available while a subscription is in a payment-failed state.
            </FAQItem>
            <FAQItem question="How do I cancel my subscription?">
              Go to Settings → Billing and click &quot;Cancel subscription.&quot; Your subscription stays active until the end of the current billing period — you won&apos;t be charged again after that. Your account and history are kept intact. You can resubscribe at any time.
            </FAQItem>
            <FAQItem question="How do I delete my account?">
              Go to Settings and scroll to the &quot;Danger zone&quot; section. Deleting your account is permanent and removes all your data including generation history. If you have an active subscription, cancelling it first is recommended so you don&apos;t get charged again.
            </FAQItem>
          </FAQCategory>
        </div>

        <div className="mt-14 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--bg-elevated)] px-6 py-6 text-center" style={{ boxShadow: 'var(--shadow-sm)' }}>
          <p className="font-semibold text-[var(--text-primary)] mb-1">Still have a question?</p>
          <p className="text-sm text-[var(--text-secondary)] mb-4">We&apos;re happy to help. Reach out and we&apos;ll get back to you within one business day.</p>
          <a
            href="/contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius)] bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors"
          >
            Contact us
          </a>
        </div>
      </main>

      <footer className="border-t border-[var(--border)] mt-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap gap-4 text-sm text-[var(--text-tertiary)]">
          <a href="/legal/terms" className="hover:text-[var(--text-secondary)] transition-colors">Terms of Service</a>
          <a href="/legal/privacy" className="hover:text-[var(--text-secondary)] transition-colors">Privacy Policy</a>
          <a href="/legal/refunds" className="hover:text-[var(--text-secondary)] transition-colors">Refund Policy</a>
          <a href="/contact" className="hover:text-[var(--text-secondary)] transition-colors">Contact</a>
        </div>
      </footer>
    </div>
  )
}

function FAQCategory({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-display font-semibold text-xl text-[var(--text-primary)] mb-4 pb-3 border-b border-[var(--border)]">{title}</h2>
      <div className="space-y-1">
        {children}
      </div>
    </div>
  )
}

function FAQItem({ question, children }: { question: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="border-b border-[var(--border)] last:border-0">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-4 py-4 text-left"
      >
        <span className="text-sm font-medium text-[var(--text-primary)]">{question}</span>
        <svg
          width="14" height="14" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          className="shrink-0 text-[var(--text-tertiary)] transition-transform duration-200"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="pb-4 text-sm text-[var(--text-secondary)] leading-relaxed space-y-2 [&_a]:text-[var(--accent)] [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-[var(--text-primary)] [&_strong]:font-medium [&_ol]:mt-2 [&_ol]:ml-5 [&_ol]:space-y-1.5 [&_ol]:list-decimal">
          {children}
        </div>
      )}
    </div>
  )
}
