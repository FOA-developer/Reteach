import { Component, useEffect, useRef, useState } from 'react'
import { cardCount, doneCount, STATUS } from '../lib/engine.js'

const BUTTONS = {
  primary: 'bg-pen text-white hover:bg-pen-dark',
  secondary: 'border-2 border-pen bg-sheet text-pen hover:bg-wash',
  quiet: 'text-pen underline decoration-2 underline-offset-4 hover:text-pen-dark',
}
const base = 'inline-flex min-h-12 items-center justify-center rounded-md px-5 py-2.5 text-center font-bold disabled:opacity-55'

export function Button({ kind = 'primary', className = '', ...props }) {
  return <button type="button" className={`${base} ${BUTTONS[kind]} ${className}`} {...props} />
}
export function LinkButton({ kind = 'primary', className = '', to, ...props }) {
  return <a href={`#/${to}`} className={`${base} ${BUTTONS[kind]} ${className}`} {...props} />
}

export function Sheet({ className = '', ...props }) {
  return <section className={`rounded-lg border border-rule bg-sheet p-5 sm:p-7 ${className}`} {...props} />
}

// Moves keyboard and screen reader focus to the new heading when a step changes.
export function StepHeading({ children, className = '' }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  return <h1 ref={ref} tabIndex={-1} className={`text-2xl sm:text-3xl ${className}`}>{children}</h1>
}

// Give it a topic to show how far through its cards the student is.
export function StatusBadge({ status, topic }) {
  let s = STATUS[status ?? topic.status]
  if (topic && topic.status !== 'solid' && doneCount(topic) > 0) s = { mark: s === STATUS.shaky ? s.mark : '◔', label: `${s === STATUS.shaky ? 'Shaky, ' : ''}${doneCount(topic)} of ${cardCount(topic)} cards` }
  return <span className="whitespace-nowrap text-base font-bold"><span aria-hidden="true">{s.mark} </span>{s.label}</span>
}

export function ErrorNote({ children, onRetry }) {
  return (
    <div role="alert" className="rounded-md border-2 border-ink bg-sheet p-4">
      <p>{children}</p>
      {onRetry && <Button kind="secondary" className="mt-3" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function Loading({ children }) {
  return <p role="status" className="py-10 text-lg font-bold">{children}</p>
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="font-bold">{label}</span>
      {hint && <span className="block text-soft">{hint}</span>}
      <span className="mt-1.5 block">{children}</span>
    </label>
  )
}
export const inputClass = 'w-full min-h-12 rounded-md border-2 border-rule bg-sheet px-3 py-2 text-ink focus:border-pen'

export function PasswordInput(props) {
  const [shown, setShown] = useState(false)
  return (
    <span className="relative block">
      <input className={`${inputClass} pr-14`} type={shown ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} />
      <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} title={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-md text-pen -outline-offset-3">
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{shown && <path d="M4 20 20 4" />}
        </svg>
      </button>
    </span>
  )
}

// Shows **bold** and `code`. Everything else stays plain text, so AI output can't add HTML.
export function Inline({ text }) {
  return text.split(/(`[^`\n]+`|\*\*.+?\*\*)/g).map((p, i) => {
    if (i % 2 === 0) return p
    return p.startsWith('`') ? <code key={i} className="rounded bg-page px-1 font-mono text-[0.92em]">{p.slice(1, -1)}</code> : <strong key={i}>{p.slice(2, -2)}</strong>
  })
}
export function RichText({ text, className = '' }) {
  return (
    <div className={`reading ${className}`}>
      {text.split(/```[^\n]*\n([\s\S]*?)(?:\n?```|$)/g).map((p, i) => (i % 2
        ? <pre key={i} tabIndex={0} className="my-3 overflow-x-auto rounded-md border border-rule bg-wash p-3 font-mono text-[0.82em] leading-relaxed"><code>{p}</code></pre>
        : p.trim() && <div key={i}><Inline text={p.replace(/^\n+|\n+$/g, '')} /></div>))}
    </div>
  )
}

// A question as the step's heading, with any code set out below it.
export function QuestionText({ text }) {
  const at = text.indexOf('```')
  const head = at > 0 ? text.slice(0, at).trim() : at === 0 ? 'Look at this code' : text
  return (
    <>
      <StepHeading className="!text-xl whitespace-pre-line !leading-snug sm:!text-2xl"><Inline text={head} /></StepHeading>
      {at >= 0 && <RichText text={text.slice(at)} />}
    </>
  )
}

export function Origin({ origin }) {
  if (origin !== 'prepared') return null
  return <p className="text-base text-soft">Prepared sample content. Live AI is not being used here.</p>
}

export class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err) { console.error(err) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto max-w-2xl p-6">
        <ErrorNote>Something went wrong on this page. Your saved work is still there.</ErrorNote>
        <Button className="mt-4" onClick={() => { window.location.hash = '#/'; window.location.reload() }}>Back to the start</Button>
      </div>
    )
  }
}
