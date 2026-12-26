import { Component, useEffect, useRef } from 'react'
import { STATUS } from '../lib/engine.js'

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

export function StatusBadge({ status }) {
  const s = STATUS[status]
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

// Shows **bold** text. Everything else stays plain text, so AI output can't add HTML.
export function RichText({ text, className = '' }) {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return <div className={`reading ${className}`}>{parts.map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))}</div>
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
