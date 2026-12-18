import { cronAuthorized, getSessionFromRequest, hasValidInternalAuth } from './session.js'

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  })
}

export function unauthorized() {
  return json({ error: 'Unauthorized' }, 401)
}

function requestPath(request) {
  const url = new URL(request.url)
  const path = url.pathname.replace(/\/+$/, '') || '/'
  return { url, path, method: request.method.toUpperCase() }
}

function allowsServerInternal(request, path) {
  if (!path.startsWith('/api/qb/')) return false
  if (path === '/api/qb/callback') return false
  return hasValidInternalAuth(request)
}

export function requireSession(request) {
  const { path } = requestPath(request)
  if (allowsServerInternal(request, path)) return null
  if (!getSessionFromRequest(request)) return unauthorized()
  return null
}

export function requireCronOrSession(request) {
  if (cronAuthorized(request)) return null
  return requireSession(request)
}

const PUBLIC_POST = new Set([
  '/api/login',
  '/api/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
])

/**
 * Gate for every /api/* request. Returns a 401 Response, or null to continue.
 * Public exceptions: login, logout, password reset, and the QuickBooks
 * callback (the callback still checks the signed OAuth state itself).
 * Scheduled jobs may present CRON_SECRET instead of a browser session.
 */
export function authorizeApiRequest(request) {
  const { url, path, method } = requestPath(request)
  if (!path.startsWith('/api')) return null

  if (method === 'POST' && PUBLIC_POST.has(path)) return null
  if (method === 'GET' && path === '/api/qb/callback') return null

  if (method === 'GET' && path === '/api/digest') return requireCronOrSession(request)
  if (method === 'GET' && path === '/api/notifications' && url.searchParams.get('action') === 'cron') {
    return requireCronOrSession(request)
  }

  return requireSession(request)
}
