import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'unit-test-service-role'
process.env.SESSION_SECRET = 'unit-test-session-secret'
process.env.CRON_SECRET = 'unit-test-cron-secret'
process.env.NODE_ENV = 'test'

const { authorizeApiRequest } = await import('../app/lib/api-guard.js')
const { createSessionToken, internalAuthHeaders, SESSION_COOKIE } = await import('../app/lib/session.js')

function request(path, { method = 'GET', cookie = '', headers = {} } = {}) {
  const all = new Headers(headers)
  if (cookie) all.set('cookie', cookie)
  return new Request(`http://localhost${path}`, { method, headers: all })
}

function sessionCookie() {
  const token = createSessionToken({ id: 1, username: 'cody', role: 'admin', name: 'Cody', email: 'cody@example.com' })
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}`
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (entry === 'route.js') out.push(path)
  }
  return out
}

describe('API authentication', { concurrency: 1 }, () => {
  test('unauthenticated data routes are rejected with 401', async () => {
    const paths = [
      '/api/tasks',
      '/api/users?action=list',
      '/api/calendar',
      '/api/comments?projectId=1',
      '/api/messages?action=conversations',
      '/api/notes',
      '/api/team',
      '/api/qb/financials?year=2026',
      '/api/qb/banking',
      '/api/lighttasks',
      '/api/goals',
      '/api/upload',
      '/api/ai',
    ]
    for (const path of paths) {
      const denied = authorizeApiRequest(request(path))
      assert.ok(denied, path)
      assert.equal(denied.status, 401, path)
      const body = await denied.json()
      assert.equal(body.error, 'Unauthorized')
      assert.equal(body.password_hash, undefined)
    }
  })

  test('credential-in-URL login is rejected and a valid session is accepted', async () => {
    const urlLogin = authorizeApiRequest(request('/api/users?action=login&username=cody&password=secret-value'))
    assert.equal(urlLogin.status, 401)
    const body = await urlLogin.clone().json()
    assert.equal(JSON.stringify(body).includes('secret-value'), false)

    const getLogin = authorizeApiRequest(request('/api/login?username=cody&password=secret-value'))
    assert.equal(getLogin.status, 401)

    const postLogin = authorizeApiRequest(request('/api/login', { method: 'POST' }))
    assert.equal(postLogin, null)
    const logout = authorizeApiRequest(request('/api/logout', { method: 'POST' }))
    assert.equal(logout, null)
    const forgot = authorizeApiRequest(request('/api/auth/forgot-password', { method: 'POST' }))
    assert.equal(forgot, null)
    const reset = authorizeApiRequest(request('/api/auth/reset-password', { method: 'POST' }))
    assert.equal(reset, null)

    const authed = authorizeApiRequest(request('/api/users?action=list', { cookie: sessionCookie() }))
    assert.equal(authed, null)
  })

  test('cron and server-to-server QuickBooks fetches are authenticated, other internal calls are not', async () => {
    const digest = authorizeApiRequest(request('/api/digest'))
    assert.equal(digest.status, 401)
    const allowed = authorizeApiRequest(request('/api/digest?secret=unit-test-cron-secret'))
    assert.equal(allowed, null)
    const bearer = authorizeApiRequest(request('/api/notifications?action=cron', {
      headers: { authorization: 'Bearer unit-test-cron-secret' },
    }))
    assert.equal(bearer, null)
    const prefs = authorizeApiRequest(request('/api/notifications?action=prefs&userId=1'))
    assert.equal(prefs.status, 401)

    const headers = internalAuthHeaders()
    const qb = authorizeApiRequest(request('/api/qb/financials?year=2026', { headers }))
    assert.equal(qb, null)
    const tasks = authorizeApiRequest(request('/api/tasks', { headers }))
    assert.equal(tasks.status, 401)
    const users = authorizeApiRequest(request('/api/users?action=list', { headers }))
    assert.equal(users.status, 401)
  })

  test('route handlers reject unauthenticated calls before reading data', async () => {
    const tasks = await import('../app/api/tasks/route.js')
    const taskRes = await tasks.GET(request('/api/tasks'))
    assert.equal(taskRes.status, 401)

    const users = await import('../app/api/users/route.js')
    const listRes = await users.GET(request('/api/users?action=list'))
    assert.equal(listRes.status, 401)
    const listBody = await listRes.json()
    assert.equal(listBody.password_hash, undefined)
    assert.equal(JSON.stringify(listBody).includes('password_hash'), false)

    const loginUrl = await users.GET(request('/api/users?action=login&username=cody&password=secret-value'))
    assert.equal(loginUrl.status, 405)
    const loginBody = await loginUrl.json()
    assert.equal(JSON.stringify(loginBody).includes('secret-value'), false)

    const resetUrl = await users.GET(request('/api/users?action=reset_password&token=abc&password=secret-value'))
    assert.equal(resetUrl.status, 405)
    assert.equal(JSON.stringify(await resetUrl.json()).includes('secret-value'), false)

    const login = await import('../app/api/login/route.js')
    const getLogin = await login.GET()
    assert.equal(getLogin.status, 405)
    const postedInUrl = await login.POST(request('/api/login?password=secret-value', { method: 'POST' }))
    assert.equal(postedInUrl.status, 400)
    assert.equal(JSON.stringify(await postedInUrl.json()).includes('secret-value'), false)

    const logout = await import('../app/api/logout/route.js')
    const loggedOut = await logout.POST()
    assert.equal(loggedOut.status, 200)
    assert.match(loggedOut.headers.get('set-cookie'), /nectera_session=/)
    assert.match(loggedOut.headers.get('set-cookie'), /Max-Age=0/)
    assert.match(loggedOut.headers.get('set-cookie'), /HttpOnly/)
    assert.match(loggedOut.headers.get('set-cookie'), /SameSite=Lax/)

    const callback = await import('../app/api/qb/callback/route.js')
    const openCallback = await callback.GET(request('/api/qb/callback?state=holdco-xtract&code=abc'))
    assert.equal(openCallback.status, 400)
    const callbackBody = await openCallback.json()
    assert.equal(callbackBody.success, undefined)
    assert.equal(callbackBody.access_token, undefined)
  })

  test('every API route requires a session, with the public exceptions checked explicitly', () => {
    const publicFiles = new Set([
      'app/api/login/route.js',
      'app/api/logout/route.js',
      'app/api/auth/forgot-password/route.js',
      'app/api/auth/reset-password/route.js',
      'app/api/qb/callback/route.js',
    ])
    const cronFiles = new Set([
      'app/api/digest/route.js',
      'app/api/notifications/route.js',
    ])

    const files = walk('app/api')
    assert.ok(files.length >= 30)

    for (const file of files) {
      const rel = file.split('app/api/').pop()
      const normalized = `app/api/${rel}`
      const src = readFileSync(file, 'utf8')
      if (publicFiles.has(normalized)) {
        assert.doesNotMatch(src, /requireSession\(/, normalized)
        if (normalized.endsWith('callback/route.js')) {
          assert.match(src, /verifyQuickBooksOAuthState/)
          assert.doesNotMatch(src, /holdco-/)
        }
        if (normalized.endsWith('login/route.js')) {
          assert.doesNotMatch(src, /searchParams\.get\('password'\)/)
          assert.match(src, /JSON body/)
        }
        continue
      }
      if (cronFiles.has(normalized)) {
        assert.match(src, /requireCronOrSession/, normalized)
        continue
      }
      assert.match(src, /requireSession|requireAdmin/, normalized)
    }

    const users = readFileSync('app/api/users/route.js', 'utf8')
    assert.match(users, /select\('id, name, username, role, email'\)/)
    assert.doesNotMatch(users, /select\('\*'\)/)
    assert.doesNotMatch(users, /adminPassword/)
    assert.doesNotMatch(users, /existingUsers/)
    assert.match(users, /requireAdmin/)

    const page = readFileSync('app/page.js', 'utf8')
    assert.doesNotMatch(page, /action=login/)
    assert.doesNotMatch(page, /Nectera2026/)
    assert.doesNotMatch(page, /adminPassword/)
    assert.doesNotMatch(page, /localStorage\.setItem\('currentUser'/)
    assert.match(page, /\/api\/login/)
    assert.match(page, /\/api\/logout/)
    assert.match(page, /res\.status === 401/)

    const reset = readFileSync('app/reset-password/page.js', 'utf8')
    assert.doesNotMatch(reset, /action=reset_password/)
    assert.match(reset, /\/api\/auth\/reset-password/)
  })
})
