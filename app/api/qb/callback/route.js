import { clearOAuthStateCookieHeader, verifyQuickBooksOAuthState } from '../../../lib/qb-oauth.js'
import { oauthClient } from '../../../lib/qb-token'
import { supabase } from '../../../lib/supabase.js'

function finish(body, status) {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  })
  headers.append('Set-Cookie', clearOAuthStateCookieHeader())
  return new Response(JSON.stringify(body), { status, headers })
}

export async function GET(request) {
  const state = verifyQuickBooksOAuthState(request)
  if (!state) return finish({ error: 'Invalid or expired OAuth state' }, 400)

  const url = new URL(request.url)
  if (url.searchParams.get('error')) {
    return finish({ error: 'QuickBooks authorization was declined' }, 400)
  }

  try {
    const authResponse = await oauthClient.createToken(request.url)
    const tokens = authResponse.getJson()
    const realmId = url.searchParams.get('realmId')
    if (!realmId || !tokens?.access_token || !tokens?.refresh_token) {
      return finish({ error: 'QuickBooks did not return tokens' }, 400)
    }

    const { error } = await supabase.from('qb_tokens').upsert({
      company: state.company,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      realm_id: realmId,
      expires_at: Date.now() + (tokens.expires_in * 1000),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'company' })

    if (error) {
      console.error('Failed to store QuickBooks tokens:', error.message)
      return finish({ error: 'Failed to store QuickBooks connection' }, 500)
    }

    return finish({ success: true, company: state.company }, 200)
  } catch (err) {
    console.error('QuickBooks callback failed:', err?.message || err)
    return finish({ error: 'QuickBooks authorization failed' }, 400)
  }
}
