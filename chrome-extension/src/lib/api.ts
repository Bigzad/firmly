import { getValidSession } from './auth'

declare const __FIRMLY_BASE_URL__: string

const BASE = __FIRMLY_BASE_URL__

// Client-side guard: only 1 in-flight generate request per popup session.
// Prevents double-click double-charge. Server-side rate limit handles scripted abuse.
let inFlight = false

export class AuthError extends Error {
  constructor() { super('NOT_AUTHENTICATED') }
}
export class CreditError extends Error {
  constructor() { super('NO_CREDITS') }
}
export class RateLimitError extends Error {
  constructor() { super('RATE_LIMITED') }
}
export class ApiError extends Error {
  constructor(public code: string, msg: string) { super(msg) }
}

async function apiFetch(path: string, body: unknown): Promise<unknown> {
  if (inFlight) throw new RateLimitError()

  const session = await getValidSession()
  if (!session) throw new AuthError()

  inFlight = true
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
        'X-Extension-Version': chrome.runtime.getManifest().version,
      },
      body: JSON.stringify(body),
    })

    if (res.status === 401) throw new AuthError()
    if (res.status === 402) throw new CreditError()
    if (res.status === 429) throw new RateLimitError()

    const json = await res.json()
    if (json.status === 'ERROR' || json.status === 'AUTH_ERROR' || json.status === 'CREDIT_ERROR') {
      throw new ApiError(json.status, json.reason ?? json.message ?? 'Request failed')
    }
    return json
  } finally {
    inFlight = false
  }
}

export interface GenerateBody {
  client_message: string
  goal: string
  tone: string
  length: string
  profession: string
  fact_toggles: Record<string, boolean>
  custom_detail?: string
  must_include?: string[]
  must_avoid?: string[]
}

export const generateReplies = (body: GenerateBody) =>
  apiFetch('/api/generate', body) as Promise<GenerateResponse>

export interface GenerateResponse {
  status: 'SUCCESS' | 'FALLBACK'
  generationId: string
  data: {
    variants: Array<{
      id?: string
      tone_variant: string
      response_text: string
      strategy_summary: string
      compliance_flags: Record<string, boolean>
    }>
    scenario_classification: Record<string, unknown>
    global_notes: Record<string, unknown>
  }
}

export async function fetchCredits(): Promise<{ credits: number; plan: string } | null> {
  const session = await getValidSession()
  if (!session) return null
  try {
    const res = await fetch(`${BASE}/api/credits`, {
      headers: { 'Authorization': `Bearer ${session.access_token}` },
    })
    return res.json()
  } catch {
    return null
  }
}
