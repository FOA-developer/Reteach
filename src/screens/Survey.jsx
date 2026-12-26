import { useState } from 'react'
import { STRUGGLES } from '../lib/engine.js'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import { Button, StepHeading } from '../ui/ui.jsx'

export const FOCUS_OPTIONS = [10, 15, 25, 40]
export const TEXT_SIZES = [['normal', 'Normal'], ['large', 'Large'], ['largest', 'Largest']]
export const SPACINGS = [['normal', 'Normal'], ['roomy', 'Roomy']]

export function Choice({ type = 'radio', name, checked, onChange, children }) {
  return (
    <label className={`flex min-h-14 items-center gap-3 rounded-md border-2 bg-sheet px-4 py-3 text-lg has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-pen ${checked ? 'border-pen font-bold' : 'border-rule hover:border-pen'}`}>
      <input type={type} name={name} checked={checked} onChange={onChange} className="size-5 shrink-0 accent-pen" />
      <span>{children}</span>
    </label>
  )
}

export function StrugglePicker({ value, onChange }) {
  return (
    <div className="grid gap-3">
      {STRUGGLES.map((s) => (
        <Choice key={s.id} type="checkbox" checked={value.includes(s.id)} onChange={() => onChange(value.includes(s.id) ? value.filter((x) => x !== s.id) : [...value, s.id])}>{s.label}</Choice>
      ))}
    </div>
  )
}

export function ReadingPicker({ draft, set }) {
  return (
    <div className="space-y-6">
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 font-bold">Text size</legend>
        {TEXT_SIZES.map(([id, label]) => <Choice key={id} name="size" checked={draft.textSize === id} onChange={() => set({ textSize: id })}>{label}</Choice>)}
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 font-bold">Spacing</legend>
        {SPACINGS.map(([id, label]) => <Choice key={id} name="spacing" checked={draft.spacing === id} onChange={() => set({ spacing: id })}>{label}</Choice>)}
      </fieldset>
      <div data-text={draft.textSize} className="rounded-md border border-rule bg-sheet p-4">
        <p style={{ fontSize: { normal: '1.1875rem', large: '1.375rem', largest: '1.625rem' }[draft.textSize], lineHeight: draft.spacing === 'roomy' ? 1.95 : 1.6 }}>This is how your study cards will look.</p>
      </div>
    </div>
  )
}

export default function Survey({ next }) {
  const { profile, change } = useStore()
  const [draft, setDraft] = useState(profile)
  const [step, setStep] = useState(0)
  const set = (part) => setDraft((d) => ({ ...d, ...part }))
  const finish = (value) => {
    change('profile', { ...value, surveyDone: true })
    go(next === 'sample' ? 'course/sample' : 'courses')
  }
  const steps = [
    { title: 'What usually goes wrong when you study?', note: 'Pick any that fit. Each one changes how your sessions work.', body: <StrugglePicker value={draft.struggles} onChange={(struggles) => set({ struggles })} /> },
    { title: 'How long can you comfortably focus?', note: 'We’ll offer a break when that time is up.', body: (
      <div className="grid gap-3">{FOCUS_OPTIONS.map((m) => <Choice key={m} name="focus" checked={draft.focusMinutes === m} onChange={() => set({ focusMinutes: m })}>{m} minutes</Choice>)}</div>
    ) },
    { title: 'What is comfortable to read?', note: 'You can change all of this later in Settings.', body: <ReadingPicker draft={draft} set={set} /> },
  ]
  const { title, note, body } = steps[step]
  const last = step === steps.length - 1
  return (
    <div className="space-y-6 pt-4">
      <p className="font-bold text-soft">Question {step + 1} of {steps.length}</p>
      <div className="space-y-2"><StepHeading key={step}>{title}</StepHeading><p>{note}</p></div>
      {body}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => (last ? finish(draft) : setStep(step + 1))}>{last ? 'Finish' : 'Next'}</Button>
        {step > 0 && <Button kind="secondary" onClick={() => setStep(step - 1)}>Back</Button>}
        <Button kind="quiet" onClick={() => finish(draft)}>Skip the rest</Button>
      </div>
    </div>
  )
}
