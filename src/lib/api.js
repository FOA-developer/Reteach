import { supabase } from './supabase.js'

export async function callApi(name, body) {
  const headers = { 'Content-Type': 'application/json' }
  const session = supabase && (await supabase.auth.getSession()).data.session
  if (session) headers.Authorization = `Bearer ${session.access_token}`
  let res
  try {
    res = await fetch(`/api/${name}`, { method: 'POST', headers, body: JSON.stringify(body) })
  } catch {
    throw Object.assign(new Error('We can’t reach the server. Check your connection and try again.'), { busy: true, offline: true })
  }
  const data = await res.json().catch(() => null)
  // busy: worth waiting for. unusable: this one piece of work can't be done, but others can.
  if (!res.ok || !data) throw Object.assign(new Error(data?.error ?? 'The server did not answer properly. Please try again.'), { busy: Boolean(data?.busy), unusable: Boolean(data?.unusable) })
  return data
}
