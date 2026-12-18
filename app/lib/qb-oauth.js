import { randomBytes } from 'crypto'
import { readCookie, safeEqualString, serializeCookie, signPayload, verifyPayload } from './session.js'

export const QB_STATE_COOKIE = 'qb_oauth_state'
export const QB_COMPANIES = new Set(['xtract', 'bcs', 'lush'])
const STATE_TTL_MS = 10 * 60 * 1000

export function createQuickBooksOAuthState(company, now = Date.now()) {
  if (!QB_COMPANIES.has(company)) return null
  const nonce = randomBytes(32).toString('base64url')
  const token = signPayload({
    v: 1,
    purpose: 'qb-oauth',
    nonce,
    company,
    iat: now,
    exp: now + STATE_TTL_MS,
  })
  return { nonce, token }
}

export function oauthStateCookieHeader(token) {
  return serializeCookie(QB_STATE_COOKIE, token, {
    maxAge: Math.floor(STATE_TTL_MS / 1000),
    path: '/api/qb',
  })
}

export function clearOAuthStateCookieHeader() {
  return serializeCookie(QB_STATE_COOKIE, '', { maxAge: 0, path: '/api/qb' })
}

export function verifyQuickBooksOAuthState(request, now = Date.now()) {
  const url = new URL(request.url)
  const nonce = url.searchParams.get('state') || ''
  const token = readCookie(request.headers.get('cookie'), QB_STATE_COOKIE)
  if (!token || !nonce) return null
  const payload = verifyPayload(token, now)
  if (!payload || payload.purpose !== 'qb-oauth') return null
  if (typeof payload.nonce !== 'string' || !safeEqualString(payload.nonce, nonce)) return null
  if (!QB_COMPANIES.has(payload.company)) return null
  return { company: payload.company, nonce: payload.nonce }
}
