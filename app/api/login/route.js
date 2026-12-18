import { json } from '../../lib/api-guard.js'
import { authenticateCredentials } from '../../lib/user-auth.js'
import { createSessionToken, sessionCookieHeader } from '../../lib/session.js'
import { supabase } from '../../lib/supabase.js'

function escapeIlike(value) {
  return value.replace(/[%_\\]/g, (char) => `\\${char}`)
}

async function findUser(identifier) {
  const escaped = escapeIlike(identifier)
  const columns = 'id, name, username, role, email, password_hash'
  const byUsername = await supabase.from('users').select(columns).ilike('username', escaped).limit(1)
  if (byUsername.error) throw byUsername.error
  if (byUsername.data?.length) return byUsername.data[0]

  if (identifier.includes('@')) {
    const byEmail = await supabase.from('users').select(columns).ilike('email', escaped).limit(1)
    if (byEmail.error) throw byEmail.error
    if (byEmail.data?.length) return byEmail.data[0]
  }
  return null
}

async function saveHash(id, passwordHash) {
  const { error } = await supabase
    .from('users')
    .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function GET() {
  return json({ error: 'Login must be sent as POST with a JSON body' }, 405)
}

export async function POST(request) {
  const url = new URL(request.url)
  if (url.searchParams.has('password') || url.searchParams.has('username') || url.searchParams.has('email')) {
    return json({ error: 'Credentials must be sent in the JSON body, not the URL' }, 400)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const identifier = body?.username || body?.email || ''
  const password = body?.password
  if (!String(identifier || '').trim() || typeof password !== 'string' || !password) {
    return json({ success: false, error: 'Invalid username or password' }, 401)
  }

  try {
    const result = await authenticateCredentials({ identifier, password, findUser, saveHash })
    if (!result.ok) {
      return json({ success: false, error: 'Invalid username or password' }, 401)
    }
    const token = createSessionToken(result.user)
    return json({ success: true, user: result.user }, 200, {
      'Set-Cookie': sessionCookieHeader(token),
    })
  } catch (err) {
    console.error('Login failed:', err?.message || err)
    return json({ success: false, error: 'Database error' }, 500)
  }
}
