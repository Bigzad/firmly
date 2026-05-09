// Typed wrappers around chrome.storage.local for extension-specific state.
// Auth tokens are handled separately in auth.ts with the firmly_auth_ prefix.

const CREDITS_TTL_MS = 30_000

interface CreditsCache {
  balance: number
  plan: string
  ts: number
}

export async function getCachedCredits(): Promise<CreditsCache | null> {
  const { ext_credits_cache } = await chrome.storage.local.get('ext_credits_cache')
  if (!ext_credits_cache) return null
  const cache = ext_credits_cache as CreditsCache
  if (Date.now() - cache.ts > CREDITS_TTL_MS) return null
  return cache
}

export async function setCachedCredits(balance: number, plan: string): Promise<void> {
  await chrome.storage.local.set({
    ext_credits_cache: { balance, plan, ts: Date.now() },
  })
}

export async function invalidateCreditCache(): Promise<void> {
  await chrome.storage.local.remove('ext_credits_cache')
}

export async function getLastTone(): Promise<string | null> {
  const { ext_last_tone } = await chrome.storage.local.get('ext_last_tone')
  return typeof ext_last_tone === 'string' ? ext_last_tone : null
}

export async function setLastTone(tone: string): Promise<void> {
  await chrome.storage.local.set({ ext_last_tone: tone })
}

export async function getLastGoal(): Promise<string | null> {
  const { ext_last_goal } = await chrome.storage.local.get('ext_last_goal')
  return typeof ext_last_goal === 'string' ? ext_last_goal : null
}

export async function setLastGoal(goal: string): Promise<void> {
  await chrome.storage.local.set({ ext_last_goal: goal })
}

export async function getPendingText(): Promise<string | null> {
  const { pendingText } = await chrome.storage.local.get('pendingText')
  if (typeof pendingText === 'string' && pendingText) {
    await chrome.storage.local.remove('pendingText')
    return pendingText
  }
  return null
}
