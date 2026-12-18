import { json, requireSession } from './api-guard.js'
import { getSessionFromRequest } from './session.js'
import { supabase } from './supabase.js'

export async function requireAdmin(request) {
  const denied = requireSession(request)
  if (denied) return { response: denied, admin: null, session: null }

  const session = getSessionFromRequest(request)
  if (!session) return { response: json({ error: 'Unauthorized' }, 401), admin: null, session: null }

  const { data, error } = await supabase
    .from('users')
    .select('id, role')
    .eq('id', session.uid)
    .maybeSingle()

  if (error) {
    console.error('Admin check failed:', error.message)
    return { response: json({ error: 'Database error' }, 500), admin: null, session }
  }
  if (!data || data.role !== 'admin') {
    return { response: json({ error: 'Forbidden' }, 403), admin: null, session }
  }
  return { response: null, admin: data, session }
}
