import { json, requireSession } from '../../lib/api-guard.js'
import { clearSessionCookieHeader, getSessionFromRequest } from '../../lib/session.js'
import { supabase } from '../../lib/supabase.js'
import { toPublicUser } from '../../lib/user-auth.js'

export async function GET(request) {
  const denied = requireSession(request)
  if (denied) return denied

  const session = getSessionFromRequest(request)
  if (!session) return json({ error: 'Unauthorized' }, 401)

  const { data, error } = await supabase
    .from('users')
    .select('id, name, username, role, email')
    .eq('id', session.uid)
    .maybeSingle()

  if (error) {
    console.error('Session lookup failed:', error.message)
    return json({ error: 'Database error' }, 500)
  }
  if (!data) {
    return json({ error: 'Unauthorized' }, 401, { 'Set-Cookie': clearSessionCookieHeader() })
  }
  return json({ user: toPublicUser(data) })
}
