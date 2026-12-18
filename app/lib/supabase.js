import { createClient } from '@supabase/supabase-js'

let client

function getClient() {
  if (client) return client
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase environment variables')
  }
  client = createClient(supabaseUrl, supabaseKey)
  return client
}

export const supabase = new Proxy({}, {
  get(_target, prop) {
    const real = getClient()
    const value = real[prop]
    return typeof value === 'function' ? value.bind(real) : value
  },
})
