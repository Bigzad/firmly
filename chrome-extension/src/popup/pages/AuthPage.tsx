import { FormEvent, useState } from 'react'
import { signIn } from '../../lib/auth'

declare const __FIRMLY_BASE_URL__: string

export function AuthPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error: signInError } = await signIn(email.trim(), password)
    if (signInError) {
      setError(signInError.message)
      setLoading(false)
    }
    // On success, useAuth() listener fires → App re-renders with session
  }

  function openSignUp() {
    chrome.tabs.create({ url: `${__FIRMLY_BASE_URL__}/sign-up` })
  }

  return (
    <div className="page auth-page">
      <div className="auth-page__logo">Firmly</div>
      <p className="auth-page__subtitle">Sign in to use the extension</p>

      <form onSubmit={handleSubmit} className="auth-form">
        <div className="field">
          <label className="field__label" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            className="field__input"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="field__input"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />
        </div>

        {error && <p className="auth-form__error">{error}</p>}

        <button type="submit" className="btn btn--primary" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="auth-page__footer">
        <span>No account? </span>
        <button onClick={openSignUp} className="link-btn">
          Sign up at firmly.so →
        </button>
      </div>
    </div>
  )
}
