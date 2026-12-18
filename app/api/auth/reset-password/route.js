import { json } from '../../../lib/api-guard.js'
import { resetPasswordWithToken } from '../../../lib/password-reset.js'

export async function POST(request) {
  const url = new URL(request.url)
  if (url.searchParams.has('password')) {
    return json({ error: 'Password must be sent in the JSON body, not the URL' }, 400)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  const result = await resetPasswordWithToken(body?.token, body?.password)
  if (!result.ok) return json({ error: result.error }, result.error === 'Failed to reset password' ? 500 : 400)
  return json({ success: true })
}
