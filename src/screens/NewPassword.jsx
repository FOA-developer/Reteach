import { useState } from 'react'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import { supabase } from '../lib/supabase.js'
import { Button, ErrorNote, Field, inputClass, StepHeading } from '../ui/ui.jsx'

export default function NewPassword() {
  const { endRecovery } = useStore()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error: err } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (err) return setError(err.code === 'same_password' ? 'That is your current password. Choose a different one.' : err.code === 'weak_password' ? 'Please choose a longer password.' : 'That didn’t work. Ask for a new link and try again.')
    go('courses')
    endRecovery()
  }
  return (
    <form onSubmit={save} className="max-w-md space-y-5 pt-6">
      <StepHeading>Choose a new password</StepHeading>
      <Field label="New password" hint="At least 8 characters"><input className={inputClass} type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button>
    </form>
  )
}
