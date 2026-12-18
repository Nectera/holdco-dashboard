import { json } from '../../../lib/api-guard.js'
import { requestPasswordReset } from '../../../lib/password-reset.js'

export async function POST(request) {
  let body
  try {
    body = await request.json()
  } catch {
    return json({ success: true })
  }

  try {
    await requestPasswordReset(body?.email)
  } catch (err) {
    console.error('Forgot password failed:', err?.message || err)
  }

  return json({ success: true })
}
