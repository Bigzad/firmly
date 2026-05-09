import { Nav } from '@/components/Nav'
import { createClient } from '@/lib/supabase/server'

export const metadata = {
  title: 'Privacy Policy — Firmly',
  description: 'Privacy Policy for Firmly.',
}

export default async function PrivacyPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="min-h-screen flex flex-col">
      <Nav isAuthenticated={Boolean(user)} />
      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-14">
        <header className="mb-10">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)] mb-2">Legal</p>
          <h1 className="font-display font-semibold text-4xl text-[var(--text-primary)] mb-3">Privacy Policy</h1>
          <p className="text-sm text-[var(--text-tertiary)]">Last updated: April 26, 2026</p>
        </header>

        <div className="prose-firmly">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Firmly (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) is committed to protecting your personal information. This Privacy Policy explains what data we collect, how we use it, and your rights in relation to it. By using the Service, you agree to the practices described here.
          </p>

          <Section title="1. Information We Collect">
            <p><strong>Account information:</strong> When you register, we collect your email address. If you sign up via a third-party provider, we receive only the basic profile information that provider shares with us (typically name and email).</p>
            <p><strong>Usage data:</strong> We collect information about how you use the Service — including which features you access, how many credits you consume, which goals and tones you select, and when you generate or copy replies. This helps us improve the product.</p>
            <p><strong>Input content:</strong> The client messages you paste into Firmly and any custom instructions or context you provide are processed to generate replies. This content is sent to our AI provider (Anthropic) for generation. We store a record of each generation in our database to power features like history and follow-up continuity.</p>
            <p><strong>Payment information:</strong> We do not store your full payment details. All billing is handled by Stripe, who processes and stores payment data under their own privacy policy. We receive only a tokenised payment reference and your subscription status.</p>
            <p><strong>Technical data:</strong> We may collect standard server logs including IP addresses, browser type, and request metadata for security and debugging purposes. This data is not linked to your identity for marketing purposes.</p>
          </Section>

          <Section title="2. How We Use Your Information">
            <p>We use the data we collect to:</p>
            <ul>
              <li>Provide and operate the Service, including generating replies and maintaining your history.</li>
              <li>Manage your account, subscription, and credit balance.</li>
              <li>Send transactional emails (e.g. account confirmation, billing receipts, password reset). We do not send marketing emails without your explicit consent.</li>
              <li>Detect and prevent fraud, abuse, and security incidents.</li>
              <li>Improve the quality and reliability of the Service using aggregated, anonymised usage patterns.</li>
              <li>Comply with legal obligations.</li>
            </ul>
            <p>We do not sell your personal data to third parties. We do not use your input content to train AI models without your explicit consent.</p>
          </Section>

          <Section title="3. Third-Party Services">
            <p>We work with a small number of trusted sub-processors to deliver the Service:</p>
            <ul>
              <li><strong>Supabase:</strong> Provides our database and authentication infrastructure. Your account data and generation history are stored in Supabase-hosted databases.</li>
              <li><strong>Anthropic:</strong> Provides the AI model that generates replies. Your input content (client messages and context) is sent to Anthropic for processing. Anthropic's API terms prohibit them from training models on API-submitted data by default.</li>
              <li><strong>Stripe:</strong> Processes all payments and manages subscription billing. Stripe is PCI-DSS compliant.</li>
            </ul>
            <p>We do not share your data with any other third parties except as required by law or with your consent.</p>
          </Section>

          <Section title="4. Data Retention">
            <p>We retain your account information and generation history for as long as your account is active. If you delete your account, we will delete your personal data within 30 days, except where we are required to retain it for legal or financial record-keeping purposes (e.g. billing records may be retained for up to 7 years).</p>
            <p>Anonymised or aggregated data that cannot be linked back to you may be retained indefinitely for product analytics.</p>
          </Section>

          <Section title="5. Cookies and Local Storage">
            <p>We use browser local storage to remember your preferences (such as your chosen theme) and to persist your most recent generation across sessions. We do not use third-party advertising cookies.</p>
            <p>We may use session cookies to maintain your authenticated state. These are essential for the Service to function and cannot be disabled.</p>
          </Section>

          <Section title="6. Your Rights">
            <p>Depending on your location, you may have the following rights regarding your personal data:</p>
            <ul>
              <li><strong>Access:</strong> You can request a copy of the personal data we hold about you.</li>
              <li><strong>Correction:</strong> You can update your account information at any time from your settings page.</li>
              <li><strong>Deletion:</strong> You can request deletion of your account and associated data. Use the account deletion option in Settings or contact us directly.</li>
              <li><strong>Data portability:</strong> You can request an export of your generation history in a machine-readable format.</li>
              <li><strong>Objection:</strong> You can object to certain processing of your data, such as analytics. Contact us to exercise this right.</li>
            </ul>
            <p>To exercise any of these rights, contact us at <a href="mailto:support@firmly.so">support@firmly.so</a> or use our <a href="/contact">contact form</a>. We will respond within 30 days.</p>
          </Section>

          <Section title="7. Data Security">
            <p>We take reasonable technical and organisational measures to protect your data against unauthorised access, loss, or disclosure. These include encrypted data transmission (TLS), access controls, and regular security reviews of our infrastructure.</p>
            <p>However, no system is completely secure. We cannot guarantee the absolute security of your data and encourage you to use a strong, unique password for your account.</p>
          </Section>

          <Section title="8. International Transfers">
            <p>Our infrastructure providers (Supabase, Anthropic, Stripe) may store or process data in the United States or other jurisdictions. By using the Service, you consent to such transfers. Where required, we rely on appropriate safeguards such as standard contractual clauses to protect your data during international transfers.</p>
          </Section>

          <Section title="9. Children's Privacy">
            <p>The Service is not directed at children under the age of 18. We do not knowingly collect personal data from children. If you believe a child has provided us with personal data, please contact us and we will delete it promptly.</p>
          </Section>

          <Section title="10. Changes to This Policy">
            <p>We may update this Privacy Policy from time to time. When we make material changes, we will notify you by email or through a notice within the Service before the changes take effect. The &quot;Last updated&quot; date at the top of this page reflects the most recent revision.</p>
          </Section>

          <Section title="11. Chrome Extension">
            <p>The Firmly Chrome extension extends the Service to your browser. It reads text that you explicitly select on a page and sends only that selected text to our servers to generate a reply — exactly as if you pasted it into the web app. The extension does not read full page content, does not monitor your browsing history, and does not access any page data beyond the text you highlight.</p>
            <p><strong>Data collected by the extension:</strong> selected text you choose to process, your email address (for authentication), and standard request metadata (IP address, extension version) used for rate limiting and security. No additional data beyond what the web app collects is gathered by the extension.</p>
            <p><strong>Authentication:</strong> The extension stores your session token in the browser's local extension storage (<code>chrome.storage.local</code>). This is equivalent in security to a web app storing a token in localStorage. The token is used solely to authenticate your requests to firmly.so.</p>
            <p><strong>Data storage:</strong> Generations made through the extension are stored in the same database as web app generations and appear in your generation history. They are subject to the same retention policy described above.</p>
          </Section>

          <Section title="12. Contact">
            <p>If you have questions or concerns about this Privacy Policy or our data practices, contact us at <a href="mailto:support@firmly.so">support@firmly.so</a> or via our <a href="/contact">contact form</a>.</p>
          </Section>
        </div>
      </main>

      <footer className="border-t border-[var(--border)] mt-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap gap-4 text-sm text-[var(--text-tertiary)]">
          <a href="/legal/terms" className="hover:text-[var(--text-secondary)] transition-colors">Terms of Service</a>
          <a href="/legal/refunds" className="hover:text-[var(--text-secondary)] transition-colors">Refund Policy</a>
          <a href="/faq" className="hover:text-[var(--text-secondary)] transition-colors">FAQ</a>
          <a href="/contact" className="hover:text-[var(--text-secondary)] transition-colors">Contact</a>
        </div>
      </footer>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display font-semibold text-lg text-[var(--text-primary)] mb-3">{title}</h2>
      <div className="space-y-3 text-[var(--text-secondary)] text-sm leading-relaxed [&_a]:text-[var(--accent)] [&_a]:underline [&_a]:underline-offset-2 [&_ul]:mt-2 [&_ul]:ml-5 [&_ul]:space-y-1.5 [&_ul]:list-disc [&_strong]:text-[var(--text-primary)] [&_strong]:font-medium">
        {children}
      </div>
    </section>
  )
}
