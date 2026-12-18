import { json, requireSession } from '../../lib/api-guard.js'
import { createQuickBooksOAuthState, oauthStateCookieHeader } from '../../lib/qb-oauth.js'
import { oauthClient, OAuthClient } from '../../lib/qb-token'

export async function GET(request) {
  const denied = requireSession(request)
  if (denied) return denied

  const company = new URL(request.url).searchParams.get('company') || 'xtract'
  const state = createQuickBooksOAuthState(company)
  if (!state) return json({ error: 'Unknown company' }, 400)

  const authUri = oauthClient.authorizeUri({
    scope: [OAuthClient.scopes.Accounting, OAuthClient.scopes.OpenId],
    state: state.nonce,
  })

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUri,
      'Set-Cookie': oauthStateCookieHeader(state.token),
      'Cache-Control': 'no-store',
    },
  })
}
