import { json } from '../../lib/api-guard.js'
import { clearSessionCookieHeader } from '../../lib/session.js'

export async function POST() {
  return json({ success: true }, 200, { 'Set-Cookie': clearSessionCookieHeader() })
}
