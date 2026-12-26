import { useEffect, useState } from 'react'
import { go } from '../lib/router.js'
import { useStore } from '../lib/store.jsx'
import { supabase } from '../lib/supabase.js'
import { Button, ErrorNote, Field, inputClass, LinkButton, StepHeading } from '../ui/ui.jsx'

const MESSAGES = {
  invalid_credentials: 'That email and password don’t match. Check both and try again.',
  email_not_confirmed: 'Please confirm your email first. The link is in your inbox.',
  user_already_exists: 'There is already an account with that email. Try logging in.',
  weak_password: 'Please choose a longer password, at least 8 characters.',
  over_email_send_rate_limit: 'Too many emails were sent recently. Please try again in an hour.',
  over_request_rate_limit: 'Too many tries. Please wait a few minutes.',
}

export default function Auth({ mode }) {
  const { user, loading, profile } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [checkEmail, setCheckEmail] = useState(false)
  const signup = mode === 'signup'
  const reset = mode === 'reset'

  useEffect(() => {
    if (user && !loading) go(profile.surveyDone ? 'courses' : 'survey/courses')
  }, [user, loading, profile.surveyDone])

  if (!supabase) {
    return (
      <div className="space-y-4 pt-6">
        <StepHeading>Accounts aren’t switched on yet</StepHeading>
        <p>You can still study. Your work is saved in this browser only.</p>
        <LinkButton to="courses">Go to courses</LinkButton>
      </div>
    )
  }
  if (checkEmail) {
    return (
      <div className="space-y-4 pt-6">
        <StepHeading>Check your email</StepHeading>
        <p>{reset ? `If ${email} has an account, a link is on its way. Open it on this device to choose a new password.` : `We sent a link to ${email}. Open it to finish making your account, then log in.`}</p>
        <LinkButton to="login">Go to log in</LinkButton>
      </div>
    )
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const home = window.location.origin + window.location.pathname
      const { data, error: err } = reset ? await supabase.auth.resetPasswordForEmail(email, { redirectTo: home })
        : signup ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: home } })
        : await supabase.auth.signInWithPassword({ email, password })
      if (err) setError(MESSAGES[err.code] ?? 'That didn’t work. Check your connection and try again.')
      else if (reset || (signup && !data.session)) setCheckEmail(true)
    } catch {
      setError('That didn’t work. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="max-w-md space-y-5 pt-6">
      <StepHeading>{reset ? 'Reset your password' : signup ? 'Make an account' : 'Log in'}</StepHeading>
      {signup && <p>Your courses and progress will be there on any device.</p>}
      <Field label="Email"><input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      {!reset && <Field label="Password" hint={signup ? 'At least 8 characters' : undefined}>
        <input className={inputClass} type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>}
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" disabled={busy}>{busy ? 'One moment…' : reset ? 'Email me a link' : signup ? 'Make my account' : 'Log in'}</Button>
      {!signup && !reset && <p><a className="font-bold text-pen underline underline-offset-4" href="#/reset">I forgot my password</a></p>}
      <p>{signup ? 'Already have an account? ' : 'New here? '}<a className="font-bold text-pen underline underline-offset-4" href={signup ? '#/login' : '#/signup'}>{signup ? 'Log in' : 'Make an account'}</a></p>
    </form>
  )
}
