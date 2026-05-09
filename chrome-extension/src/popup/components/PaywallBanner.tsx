declare const __FIRMLY_BASE_URL__: string

export function PaywallBanner() {
  function openUpgrade() {
    chrome.tabs.create({ url: `${__FIRMLY_BASE_URL__}/settings` })
  }

  return (
    <div className="paywall-banner">
      <p className="paywall-banner__text">You're out of replies.</p>
      <button onClick={openUpgrade} className="paywall-banner__btn">
        Upgrade to continue →
      </button>
    </div>
  )
}
