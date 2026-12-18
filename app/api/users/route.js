import { requireAdmin } from '../../lib/admin.js'
import { json, requireSession } from '../../lib/api-guard.js'
import { sendWelcomeEmail } from '../../lib/email.js'
import { hashPassword } from '../../lib/password.js'
import { supabase } from '../../lib/supabase.js'
import { toPublicUser } from '../../lib/user-auth.js'

const ROLES = new Set(['admin', 'member', 'developer', 'guest'])

function escapeIlike(value) {
  return String(value).replace(/[%_\\]/g, (char) => `\\${char}`)
}

export async function GET(request) {
  const action = new URL(request.url).searchParams.get('action')

  if (action === 'login' || action === 'reset_password') {
    return json({ error: 'Credentials must be sent as POST with a JSON body' }, 405)
  }

  const denied = requireSession(request)
  if (denied) return denied

  if (action === 'list') {
    const { data, error } = await supabase
      .from('users')
      .select('id, name, username, role, email')
      .order('name', { ascending: true })

    if (error) return json({ error: 'Database error' }, 500)
    return json((data || []).map(toPublicUser))
  }

  return json({ error: 'Invalid action' }, 400)
}

export async function POST(request) {
  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  const action = body?.action
  if (action === 'login' || action === 'forgot_password' || action === 'reset_password') {
    return json({ error: 'Use the dedicated authentication endpoint' }, 405)
  }

  const adminCheck = await requireAdmin(request)
  if (adminCheck.response) return adminCheck.response

  if (action === 'create') {
    const name = String(body.name || '').trim()
    const username = String(body.username || '').trim()
    const email = String(body.email || '').trim()
    const password = body.password
    const role = ROLES.has(body.role) ? body.role : 'member'

    if (!name || !username || typeof password !== 'string' || password.length < 6 || password.length > 256) {
      return json({ error: 'Name, username, and a password of at least 6 characters are required' }, 400)
    }

    const { data: usernameCheck, error: checkError } = await supabase
      .from('users')
      .select('id')
      .ilike('username', escapeIlike(username))
      .limit(1)

    if (checkError) return json({ error: 'Database error' }, 500)
    if (usernameCheck && usernameCheck.length > 0) {
      return json({ error: 'Username already exists' }, 400)
    }

    const passwordHash = await hashPassword(password)
    const { error: insertError } = await supabase.from('users').insert({
      name,
      username,
      email,
      password_hash: passwordHash,
      role,
    })

    if (insertError) return json({ error: 'Failed to create user' }, 500)

    if (email) {
      try {
        await sendWelcomeEmail({ name, username, email })
      } catch (err) {
        console.error('Welcome email failed:', err?.message || err)
      }
    }

    return json({ success: true })
  }

  if (action === 'update') {
    const role = ROLES.has(body.role) ? body.role : 'member'
    const name = String(body.name || '').trim()
    const email = String(body.email || '').trim()
    if (!body.userId || !name) return json({ error: 'Name is required' }, 400)

    if (role !== 'admin') {
      const { data: target, error: targetError } = await supabase
        .from('users')
        .select('id, role')
        .eq('id', body.userId)
        .maybeSingle()
      if (targetError) return json({ error: 'Database error' }, 500)
      if (target?.role === 'admin') {
        const { count, error: countError } = await supabase
          .from('users')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'admin')
        if (countError) return json({ error: 'Database error' }, 500)
        if ((count || 0) <= 1) return json({ error: 'Cannot remove the last admin' }, 400)
      }
    }

    const { error: updateError } = await supabase
      .from('users')
      .update({ name, email, role, updated_at: new Date().toISOString() })
      .eq('id', body.userId)

    if (updateError) return json({ error: 'Failed to update user' }, 500)
    return json({ success: true })
  }

  if (action === 'reset_password_admin') {
    const password = body.newPassword
    if (!body.userId || typeof password !== 'string' || password.length < 6 || password.length > 256) {
      return json({ error: 'A new password of at least 6 characters is required' }, 400)
    }
    const passwordHash = await hashPassword(password)
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
      .eq('id', body.userId)
    if (updateError) return json({ error: 'Failed to reset password' }, 500)
    return json({ success: true })
  }

  if (action === 'delete') {
    if (!body.userId) return json({ error: 'User is required' }, 400)
    if (Number(body.userId) === Number(adminCheck.admin.id)) {
      return json({ error: 'You cannot delete your own account' }, 400)
    }

    const { data: target, error: targetError } = await supabase
      .from('users')
      .select('id, role')
      .eq('id', body.userId)
      .maybeSingle()
    if (targetError) return json({ error: 'Database error' }, 500)
    if (!target) return json({ error: 'User not found' }, 404)

    if (target.role === 'admin') {
      const { count, error: countError } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin')
      if (countError) return json({ error: 'Database error' }, 500)
      if ((count || 0) <= 1) return json({ error: 'Cannot delete the last admin' }, 400)
    }

    const { error: deleteError } = await supabase.from('users').delete().eq('id', body.userId)
    if (deleteError) return json({ error: 'Failed to delete user' }, 500)
    return json({ success: true })
  }

  return json({ error: 'Invalid action' }, 400)
}
