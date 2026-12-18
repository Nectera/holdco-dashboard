import { randomBytes } from 'crypto'
import { escapeHtml } from './html.js'
import { hashPassword } from './password.js'
import { supabase } from './supabase.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function requestPasswordReset(email) {
  const normalized = String(email || '').trim()
  if (!EMAIL_RE.test(normalized) || normalized.length > 255) return

  const { data: users, error: selectError } = await supabase
    .from('users')
    .select('id, name')
    .ilike('email', normalized.replace(/[%_\\]/g, (char) => `\\${char}`))
    .limit(1)

  if (selectError || !users || users.length === 0) return

  const user = users[0]
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString()

  const { error: insertError } = await supabase
    .from('password_reset_tokens')
    .insert({ user_id: user.id, token, expires_at: expiresAt })

  if (insertError) {
    console.error('Failed to create reset token:', insertError.message)
    return
  }

  const base = process.env.NEXT_PUBLIC_APP_URL || 'https://necteraholdings.com'
  const resetUrl = `${base.replace(/\/$/, '')}/reset-password?token=${token}`
  const safeName = escapeHtml(user.name || 'there')

  if (!process.env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set; password reset email was not sent')
    return
  }

  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Nectera Dashboard <onboarding@resend.dev>',
        to: [normalized],
        subject: 'Reset your Nectera password',
        html: `<div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:24px"><div style="background:#0f0e0d;padding:16px 24px;border-radius:6px 6px 0 0"><h2 style="color:#c9a84c;margin:0">Nectera Holdings</h2></div><div style="background:#fdfaf5;border:1px solid #e0d8cc;border-top:none;padding:24px;border-radius:0 0 6px 6px"><p>Hi ${safeName},</p><p>Click the link below to reset your password. This link expires in 1 hour.</p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:10px 20px;background:#0f0e0d;color:white;border-radius:4px;text-decoration:none;margin:16px 0">Reset Password</a><p style="color:#8a8070;font-size:0.8rem">If you didn't request this, ignore this email.</p></div></div>`,
      }),
    })
  } catch (err) {
    console.error('Failed to send reset email:', err?.message || err)
  }
}

export async function resetPasswordWithToken(token, password) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    return { ok: false, error: 'Invalid or expired reset link' }
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 256) {
    return { ok: false, error: 'Password must be at least 6 characters' }
  }

  const { data: resetTokens, error: selectError } = await supabase
    .from('password_reset_tokens')
    .select('user_id, expires_at')
    .eq('token', token)
    .limit(1)

  if (selectError || !resetTokens || resetTokens.length === 0) {
    return { ok: false, error: 'Invalid or expired reset link' }
  }

  const resetToken = resetTokens[0]
  if (new Date(resetToken.expires_at) < new Date()) {
    return { ok: false, error: 'Invalid or expired reset link' }
  }

  const passwordHash = await hashPassword(password)
  const { error: updateError } = await supabase
    .from('users')
    .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
    .eq('id', resetToken.user_id)

  if (updateError) {
    console.error('Failed to reset password:', updateError.message)
    return { ok: false, error: 'Failed to reset password' }
  }

  const { error: deleteError } = await supabase
    .from('password_reset_tokens')
    .delete()
    .eq('token', token)

  if (deleteError) console.error('Failed to delete reset token:', deleteError.message)
  return { ok: true }
}
