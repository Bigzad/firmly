const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Extension-Version',
}

export function withCors(response: Response): Response {
  const headers = new Headers(response.headers)
  Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v))
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

export function corsOptions(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS })
}
