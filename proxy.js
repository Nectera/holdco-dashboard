import { NextResponse } from 'next/server'
import { authorizeApiRequest } from './app/lib/api-guard.js'

export async function proxy(request) {
  const denied = authorizeApiRequest(request)
  if (denied) return denied
  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*'],
}
