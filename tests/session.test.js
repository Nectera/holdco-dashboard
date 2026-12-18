import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'crypto'
import {
  SESSION_COOKIE,
  clearSessionCookieHeader,
  createSessionToken,
  cronAuthorized,
  getSessionFromRequest,
  getSigningKey,
  hasValidInternalAuth,
  internalAuthHeaders,
  sessionCookieHeader,
  signPayload,
  verifySessionToken,
} from '../app/lib/session.js'
import { createQuickBooksOAuthState, oauthStateCookieHeader, verifyQuickBooksOAuthState } from '../app/lib/qb-oauth.js'

const user = { id: 7, username: 'cody', role: 'admin', name: 'Cody', email: 'cody@example.com' }

describe('session signing', { concurrency: 1 }, () => {
  test('signs and verifies a session token', () => {
    process.env.SESSION_SECRET = 'unit-test-session-secret'
    const token = createSessionToken(user)
    const session = verifySessionToken(token)
    assert.equal(session.uid, 7)
    assert.equal(session.username, 'cody')
    assert.equal(session.role, 'admin')
    assert.equal(session.purpose, 'session')
    assert.ok(session.exp > Date.now())
  })

  test('rejects a tampered token and an expired token', () => {
    process.env.SESSION_SECRET = 'unit-test-session-secret'
    const token = createSessionToken(user)
    const [body, sig] = token.split('.')
    const flipped = sig.slice(0, -1) + (sig.endsWith('a') ? 'b' : 'a')
    assert.equal(verifySessionToken(`${body}.${flipped}`), null)
    assert.equal(verifySessionToken(`${body}x.${sig}`), null)

    const expired = signPayload({
      v: 1,
      purpose: 'session',
      uid: 7,
      username: 'cody',
      role: 'admin',
      name: 'Cody',
      email: 'cody@example.com',
      iat: Date.now() - 10_000,
      exp: Date.now() - 1_000,
    })
    assert.equal(verifySessionToken(expired), null)
  })

  test('cookie is HttpOnly and SameSite=Lax, and Secure only in production', () => {
    const previous = process.env.NODE_ENV
    try {
      process.env.NODE_ENV = 'test'
      const dev = sessionCookieHeader('token-value')
      assert.match(dev, new RegExp(`^${SESSION_COOKIE}=`))
      assert.match(dev, /HttpOnly/)
      assert.match(dev, /SameSite=Lax/)
      assert.doesNotMatch(dev, /Secure/)

      process.env.NODE_ENV = 'production'
      const prod = sessionCookieHeader('token-value')
      assert.match(prod, /HttpOnly/)
      assert.match(prod, /SameSite=Lax/)
      assert.match(prod, /Secure/)

      const cleared = clearSessionCookieHeader()
      assert.match(cleared, /Max-Age=0/)
      assert.match(cleared, /HttpOnly/)
      assert.match(cleared, /SameSite=Lax/)
    } finally {
      process.env.NODE_ENV = previous
    }
  })

  test('reads the session back from the cookie header', () => {
    process.env.SESSION_SECRET = 'unit-test-session-secret'
    const token = createSessionToken(user)
    const header = sessionCookieHeader(token)
    const request = new Request('http://localhost/api/tasks', {
      headers: { cookie: header.split(';')[0] },
    })
    const session = getSessionFromRequest(request)
    assert.equal(session.username, 'cody')
    assert.equal(session.email, 'cody@example.com')
  })

  test('SESSION_SECRET wins over the derived service-role key', () => {
    const previousSecret = process.env.SESSION_SECRET
    const previousRole = process.env.SUPABASE_SERVICE_ROLE_KEY
    try {
      delete process.env.SESSION_SECRET
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test-value'
      const expected = createHmac('sha256', 'nectera-session-key-v1').update('service-role-test-value').digest()
      assert.deepEqual(getSigningKey(), expected)

      const derivedToken = createSessionToken(user)
      assert.ok(verifySessionToken(derivedToken))

      process.env.SESSION_SECRET = 'explicit-session-secret'
      assert.equal(verifySessionToken(derivedToken), null)
      assert.ok(verifySessionToken(createSessionToken(user)))
    } finally {
      if (previousSecret === undefined) delete process.env.SESSION_SECRET
      else process.env.SESSION_SECRET = previousSecret
      if (previousRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY
      else process.env.SUPABASE_SERVICE_ROLE_KEY = previousRole
    }
  })

  test('internal auth is not a user session and cron secrets compare exactly', () => {
    process.env.SESSION_SECRET = 'unit-test-session-secret'
    process.env.CRON_SECRET = 'unit-test-cron-secret'
    const headers = internalAuthHeaders()
    const internal = new Request('http://localhost/api/qb/financials', { headers })
    assert.equal(hasValidInternalAuth(internal), true)
    assert.equal(getSessionFromRequest(internal), null)

    const cron = new Request('http://localhost/api/digest?secret=unit-test-cron-secret')
    assert.equal(cronAuthorized(cron), true)
    const bearer = new Request('http://localhost/api/digest', {
      headers: { authorization: 'Bearer unit-test-cron-secret' },
    })
    assert.equal(cronAuthorized(bearer), true)
    const wrong = new Request('http://localhost/api/digest?secret=nope')
    assert.equal(cronAuthorized(wrong), false)
  })

  test('QuickBooks OAuth state is a signed one-time nonce bound to the company', () => {
    process.env.SESSION_SECRET = 'unit-test-session-secret'
    assert.equal(createQuickBooksOAuthState('not-a-company'), null)
    const state = createQuickBooksOAuthState('bcs')
    const cookie = oauthStateCookieHeader(state.token).split(';')[0]
    assert.match(oauthStateCookieHeader(state.token), /HttpOnly/)
    assert.match(oauthStateCookieHeader(state.token), /SameSite=Lax/)
    assert.match(oauthStateCookieHeader(state.token), /Path=\/api\/qb/)

    const ok = new Request(`http://localhost/api/qb/callback?state=${encodeURIComponent(state.nonce)}&code=abc`, {
      headers: { cookie },
    })
    assert.deepEqual(verifyQuickBooksOAuthState(ok), { company: 'bcs', nonce: state.nonce })

    const swapped = new Request('http://localhost/api/qb/callback?state=holdco-bcs&code=abc', {
      headers: { cookie },
    })
    assert.equal(verifyQuickBooksOAuthState(swapped), null)

    const missing = new Request(`http://localhost/api/qb/callback?state=${encodeURIComponent(state.nonce)}`)
    assert.equal(verifyQuickBooksOAuthState(missing), null)
  })
})
