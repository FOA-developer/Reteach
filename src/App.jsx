import { useState } from 'react'
import { APP_NAME } from './config.js'

// Temporary step 1 page: proves the live site can reach the AI through /api.
export default function App() {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function checkConnection() {
    setLoading(true)
    setMessage('')
    try {
      const res = await fetch('/api/ping', { method: 'POST' })
      const data = await res.json()
      setMessage(res.ok ? `Connected. The AI replied: ${data.reply}` : `Not connected: ${data.error}`)
    } catch {
      setMessage('Not connected: the server did not send a valid reply. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 bg-white p-6 text-slate-900">
      <h1 className="text-3xl font-semibold">{APP_NAME}</h1>
      <button
        type="button"
        onClick={checkConnection}
        disabled={loading}
        className="min-h-12 rounded-lg bg-teal-800 px-5 py-3 text-lg font-medium text-white hover:bg-teal-900 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:opacity-60"
      >
        {loading ? 'Checking…' : 'Check AI connection'}
      </button>
      <p role="status" className="min-h-14 text-lg">{message}</p>
    </main>
  )
}
