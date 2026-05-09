import { useEffect, useState } from 'react'
import { useAuth } from './hooks/useAuth'
import { useCredits } from './hooks/useCredits'
import { useGenerate } from './hooks/useGenerate'
import { AuthPage } from './pages/AuthPage'
import { GeneratorPage } from './pages/GeneratorPage'
import { ResultsPage } from './pages/ResultsPage'
import { CreditsBadge } from './components/CreditsBadge'
import { getPendingText } from '../lib/storage'
import { clearAuth } from '../lib/auth'

declare const __FIRMLY_BASE_URL__: string

type View = 'generator' | 'results'

export function App() {
  const { session, loading: authLoading } = useAuth()
  const { credits, refresh: refreshCredits } = useCredits(!!session)
  const { variants, loading: genLoading, error: genError, generate, reset } = useGenerate()
  const [view, setView] = useState<View>('generator')
  const [prefillText, setPrefillText] = useState('')

  useEffect(() => {
    // 1. Check for text saved by the context menu right-click flow
    getPendingText().then(text => {
      if (text) { setPrefillText(text); return }

      // 2. Fallback: grab selected text from the active tab
      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        if (!tab?.id) return
        chrome.tabs.sendMessage(tab.id, { type: 'GET_SELECTION' }, res => {
          if (chrome.runtime.lastError) return
          if (res?.text) setPrefillText(res.text)
        })
      })
    })
  }, [])

  function handleBack() {
    reset()
    setView('generator')
    refreshCredits()
  }

  function openSettings() {
    chrome.tabs.create({ url: `${__FIRMLY_BASE_URL__}/settings` })
  }

  if (authLoading) {
    return (
      <div className="popup-root">
        <div className="spinner-page"><div className="spinner" /></div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="popup-root">
        <AuthPage />
      </div>
    )
  }

  return (
    <div className="popup-root">
      <header className="popup-header">
        <span className="popup-header__logo">Firmly</span>
        <div className="popup-header__right">
          <CreditsBadge credits={credits} />
          <button className="icon-btn" onClick={openSettings} title="Settings">⚙</button>
          <button className="icon-btn" onClick={clearAuth} title="Sign out">↩</button>
        </div>
      </header>

      {view === 'generator' && (
        <GeneratorPage
          prefillText={prefillText}
          credits={credits}
          loading={genLoading}
          error={genError}
          onGenerate={generate}
          onSuccess={() => setView('results')}
        />
      )}

      {view === 'results' && variants && (
        <ResultsPage
          variants={variants}
          onBack={handleBack}
        />
      )}
    </div>
  )
}
