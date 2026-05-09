import { FormEvent, useEffect, useState } from 'react'
import { GoalSelect } from '../components/GoalSelect'
import { ToneChips } from '../components/ToneChips'
import { PaywallBanner } from '../components/PaywallBanner'
import { GoalId, ToneId, DEFAULT_FACT_TOGGLES } from '../../lib/constants'
import { getLastGoal, getLastTone, setLastGoal, setLastTone } from '../../lib/storage'
import { GenerateBody } from '../../lib/api'

interface Props {
  prefillText: string
  credits: number | null
  loading: boolean
  error: string | null
  onGenerate: (body: GenerateBody) => Promise<boolean>
  onSuccess: () => void
}

export function GeneratorPage({ prefillText, credits, loading, error, onGenerate, onSuccess }: Props) {
  const [message, setMessage] = useState(prefillText)
  const [goal, setGoal] = useState<GoalId>('enforce_scope_boundary')
  const [tone, setTone] = useState<ToneId>('balanced')

  // Restore last-used goal and tone on mount
  useEffect(() => {
    getLastGoal().then(g => { if (g) setGoal(g as GoalId) })
    getLastTone().then(t => { if (t) setTone(t as ToneId) })
  }, [])

  // Keep prefill in sync if it arrives after mount (async tab selection)
  useEffect(() => {
    if (prefillText && !message) setMessage(prefillText)
  }, [prefillText])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!message.trim()) return

    await setLastGoal(goal)
    await setLastTone(tone)

    const ok = await onGenerate({
      client_message: message.trim(),
      goal,
      tone,
      length: 'medium',
      profession: 'designer',
      fact_toggles: DEFAULT_FACT_TOGGLES,
    })

    if (ok) onSuccess()
  }

  const outOfCredits = credits !== null && credits <= 0

  return (
    <div className="page generator-page">
      <form onSubmit={handleSubmit} className="generator-form">
        <div className="field">
          <label className="field__label" htmlFor="client-msg">Client message</label>
          <textarea
            id="client-msg"
            className="field__textarea"
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Paste a difficult client message…"
            rows={4}
            maxLength={3000}
            required
          />
        </div>

        <GoalSelect value={goal} onChange={setGoal} />
        <ToneChips value={tone} onChange={setTone} />

        {error && <p className="error-text">{error}</p>}

        {outOfCredits ? (
          <PaywallBanner />
        ) : (
          <button
            type="submit"
            className="btn btn--primary"
            disabled={loading || !message.trim()}
          >
            {loading ? 'Generating…' : 'Generate Reply →'}
          </button>
        )}
      </form>

      <p className="privacy-note">Only the text you paste here is sent to our servers.</p>
    </div>
  )
}
