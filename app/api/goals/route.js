import { supabase } from '../../lib/supabase.js'
import { requireSession } from '../../lib/api-guard.js'

export async function GET(request) {
  const denied = requireSession(request)
  if (denied) return denied

  try {
    const { data, error } = await supabase
      .from('goals')
      .select('data')
      .limit(1)
      .single()

    if (error && error.code !== 'PGRST116') {
      console.error('Supabase error:', error)
      return new Response(JSON.stringify({}), { headers: { 'Content-Type': 'application/json' } })
    }

    const goals = data?.data || {}
    return new Response(JSON.stringify(goals), { headers: { 'Content-Type': 'application/json' } })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 })
  }
}

export async function POST(request) {
  const denied = requireSession(request)
  if (denied) return denied

  try {
    const body = await request.json()

    const { error } = await supabase
      .from('goals')
      .upsert(
        { id: 1, data: body, updated_at: new Date().toISOString() },
        { onConflict: 'id' }
      )

    if (error) {
      console.error('Supabase error:', error)
      return new Response(JSON.stringify({ error: error.message }), { status: 500 })
    }

    return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 })
  }
}
