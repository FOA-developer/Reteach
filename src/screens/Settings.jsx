import { useState } from 'react'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import { Button, ErrorNote } from '../ui/ui.jsx'
import { Choice, FOCUS_OPTIONS, ReadingPicker, StrugglePicker } from './Survey.jsx'

export default function Settings() {
  const { profile, change, deleteEverything, user } = useStore()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (part) => change('profile', { ...profile, ...part, surveyDone: true })

  async function remove() {
    setBusy(true)
    setError('')
    try { await deleteEverything(); go('') } catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <div className="space-y-10 pt-4">
      <div><h1 className="text-3xl">Settings</h1><p className="mt-2">Changes save as you make them, and shape your next session.</p></div>
      <section className="space-y-3"><h2 className="text-2xl">What usually goes wrong when you study?</h2><StrugglePicker value={profile.struggles} onChange={(struggles) => set({ struggles })} /></section>
      <section className="space-y-3"><h2 className="text-2xl">Comfortable focus time</h2><div className="grid gap-3 sm:grid-cols-4">{FOCUS_OPTIONS.map((m) => <Choice key={m} name="focus" checked={profile.focusMinutes === m} onChange={() => set({ focusMinutes: m })}>{m} min</Choice>)}</div></section>
      <section className="space-y-3"><h2 className="text-2xl">Reading comfort</h2><ReadingPicker draft={profile} set={set} /></section>
      <section className="space-y-3 border-t border-rule pt-6">
        <h2 className="text-2xl">Delete my data</h2>
        <p>{user ? 'This deletes your account, courses, notes, answers and progress. It can’t be undone.' : 'This deletes everything Reteach saved in this browser. It can’t be undone.'}</p>
        {error && <ErrorNote>{error}</ErrorNote>}
        {confirming
          ? <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={remove}>{busy ? 'Deleting…' : 'Yes, delete everything'}</Button><Button kind="secondary" disabled={busy} onClick={() => setConfirming(false)}>Keep my data</Button></div>
          : <Button kind="secondary" onClick={() => setConfirming(true)}>Delete my data</Button>}
      </section>
    </div>
  )
}
