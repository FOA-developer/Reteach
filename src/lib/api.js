import { supabase } from './supabase.js'

export async function callApi(name, body) {
  const headers = { 'Content-Type': 'application/json' }
  const session = supabase && (await supabase.auth.getSession()).data.session
  if (session) headers.Authorization = `Bearer ${session.access_token}`
  let res
  try {
    res = await fetch(`/api/${name}`, { method: 'POST', headers, body: JSON.stringify(body) })
  } catch {
    throw new Error('We can’t reach the server. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.error ?? 'The server did not answer properly. Please try again.')
  return data
}
