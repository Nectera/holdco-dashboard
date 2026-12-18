import { createHmac, timingSafeEqual } from 'crypto'

export const SESSION_COOKIE = 'nectera_session'
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14
const INTERNAL_TTL_MS = 60 * 1000

/**
 * HMAC key for session tokens.
 * Prefer SESSION_SECRET. Otherwise derive a dedicated key from the Supabase
 * service role so production works without a new env var and without a
 * hardcoded secret in the repo.
 */
export function getSigningKey() {
  if (process.env.SESSION_SECRET) {
    return Buffer.from(process.env.SESSION_SECRET, 'utf8')
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY is required to sign sessions')
  }
  return createHmac('sha256', 'nectera-session-key-v1')
    .update(process.env.SUPABASE_SERVICE_ROLE_KEY)
    .digest()
}

export function safeEqualString(left, right) {
  const a = Buffer.from(String(left))
  const b = Buffer.from(String(right))
  if (a.length !== b.length) {
    timingSafeEqual(a, a)
    return false
  }
  return timingSafeEqual(a, b)
}

export function signPayload(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', getSigningKey()).update(body).digest('base64url')
  return `${body}.${sig}`
}

export function verifyPayload(token, now = Date.now()) {
  if (typeof token !== 'string' || !token) return null
  const dot = token.indexOf('.')
  if (dot <= 0 || dot !== token.lastIndexOf('.')) return null
  const body = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  let expected
  try {
    expected = createHmac('sha256', getSigningKey()).update(body).digest('base64url')
  } catch {
    return null
  }
  if (!safeEqualString(sig, expected)) return null
  let payload
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch {
    return null
  }
  if (!payload || typeof payload.exp !== 'number' || payload.exp <= now) return null
  return payload
}

export function createSessionToken(user, now = Date.now()) {
  return signPayload({
    v: 1,
    purpose: 'session',
    uid: user.id,
    username: user.username,
    role: user.role,
    name: user.name,
    email: user.email || '',
    iat: now,
    exp: now + SESSION_MAX_AGE_SECONDS * 1000,
  })
}

export function verifySessionToken(token, now = Date.now()) {
  const payload = verifyPayload(token, now)
  if (!payload || payload.purpose !== 'session' || payload.uid == null) return null
  return payload
}

export function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const key = part.slice(0, idx).trim()
    if (key !== name) continue
    const raw = part.slice(idx + 1).trim()
    try {
      return decodeURIComponent(raw)
    } catch {
      return raw
    }
  }
  return null
}

export function serializeCookie(name, value, { maxAge, path = '/', secure, httpOnly = true, sameSite = 'Lax' } = {}) {
  const isSecure = secure ?? process.env.NODE_ENV === 'production'
  const parts = [`${name}=${value == null ? '' : encodeURIComponent(value)}`, `Path=${path}`]
  if (maxAge != null) parts.push(`Max-Age=${maxAge}`)
  if (httpOnly) parts.push('HttpOnly')
  if (sameSite) parts.push(`SameSite=${sameSite}`)
  if (isSecure) parts.push('Secure')
  return parts.join('; ')
}

export function sessionCookieHeader(token, options) {
  return serializeCookie(SESSION_COOKIE, token, { maxAge: SESSION_MAX_AGE_SECONDS, ...options })
}

export function clearSessionCookieHeader(options) {
  return serializeCookie(SESSION_COOKIE, '', { maxAge: 0, ...options })
}

export function getSessionFromRequest(request) {
  try {
    const token = readCookie(request.headers.get('cookie'), SESSION_COOKIE)
    if (!token) return null
    return verifySessionToken(token)
  } catch {
    return null
  }
}

export function internalAuthHeaders(now = Date.now()) {
  const token = signPayload({
    v: 1,
    purpose: 'internal',
    iat: now,
    exp: now + INTERNAL_TTL_MS,
  })
  return { 'x-nectera-internal': token }
}

export function hasValidInternalAuth(request, now = Date.now()) {
  try {
    const token = request.headers.get('x-nectera-internal')
    if (!token) return false
    const payload = verifyPayload(token, now)
    return !!payload && payload.purpose === 'internal'
  } catch {
    return false
  }
}

function bearerToken(request) {
  const header = request.headers.get('authorization') || ''
  const match = header.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : ''
}

export function cronAuthorized(request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const url = new URL(request.url)
  const provided = [
    url.searchParams.get('secret') || '',
    bearerToken(request),
    request.headers.get('x-cron-secret') || '',
  ]
  return provided.some((value) => value && safeEqualString(value, secret))
}
