import { useEffect } from 'react'
import { APP_NAME } from './config.js'
import { useRoute } from './lib/router.js'
import { useStore } from './lib/store.jsx'
import { useUploads } from './lib/uploads.jsx'
import Auth from './screens/Auth.jsx'
import Course from './screens/Course.jsx'
import Courses from './screens/Courses.jsx'
import ExamPage from './screens/ExamPage.jsx'
import Landing from './screens/Landing.jsx'
import Material from './screens/Material.jsx'
import NewPassword from './screens/NewPassword.jsx'
import Past from './screens/Past.jsx'
import Privacy from './screens/Privacy.jsx'
import Session from './screens/Session.jsx'
import Settings from './screens/Settings.jsx'
import Style from './screens/Style.jsx'
import Survey from './screens/Survey.jsx'
import { Button, ErrorNote, LinkButton, Loading } from './ui/ui.jsx'
import UploadStatus from './ui/UploadStatus.jsx'

export default function App() {
  const store = useStore()
  const uploads = useUploads()
  const [page, id, view, extra] = useRoute()
  const { textSize, spacing } = store.profile

  useEffect(() => {
    document.documentElement.dataset.text = textSize
    document.documentElement.dataset.spacing = spacing
  }, [textSize, spacing])

  const inSession = page === 'course' && (view === 'session' || view === 'exam' || view === 'past')
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-4 sm:px-6">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main').focus() }} className="sr-only focus:not-sr-only focus:p-3">Skip to content</a>
      <header className="flex flex-wrap items-center justify-between gap-x-4 py-4">
        <a href="#/" className="py-2 font-display text-2xl font-extrabold tracking-tight">{APP_NAME}</a>
        {!inSession && (
          <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5">
            <a className="py-3 font-bold hover:underline" href="#/courses">Courses</a>
            <a className="py-3 font-bold hover:underline" href="#/settings">Settings</a>
            {store.accountsOn && (store.user
              ? <button type="button" className="py-3 font-bold hover:underline" onClick={async () => { if (uploads.busy && !window.confirm('We’re still reading your material. Log out and stop?')) return; await store.logOut(); window.location.hash = '#/' }}>Log out</button>
              : <a className="py-3 font-bold hover:underline" href="#/login">Log in</a>)}
          </nav>
        )}
      </header>
      {__PRACTICE_AI__ && <p className="mb-4 rounded-md border-2 border-ink bg-sheet px-4 py-2 font-bold">Practice mode: AI replies are made up, so testing is free.</p>}
      {store.problem && (
        <div className="mb-4">
          <ErrorNote onRetry={store.loading ? store.retryLoad : undefined}>{store.problem}</ErrorNote>
          {!store.loading && <Button kind="quiet" onClick={store.clearProblem}>Dismiss</Button>}
        </div>
      )}
      {!inSession && <UploadStatus hideFor={view === 'material' ? id : null} />}
      <main id="main" tabIndex={-1} className="flex-1 pb-16 outline-none">
        <Page page={page} id={id} view={view} extra={extra} />
      </main>
      {!inSession && (
        <footer className="border-t border-rule py-5 text-base text-soft">
          <a className="underline underline-offset-4" href="#/privacy">Privacy and your data</a>
        </footer>
      )}
    </div>
  )
}

function Page({ page, id, view, extra }) {
  const store = useStore()
  if (store.recovering) return <NewPassword />
  // Links in emails come back with their own kind of address.
  if (page?.startsWith('error=')) {
    return (
      <div className="space-y-4 py-8">
        <h1 className="text-3xl">That link has expired</h1>
        <p>Email links work once, for a short time. Ask for a new one.</p>
        <LinkButton to="reset">Reset my password</LinkButton>
      </div>
    )
  }
  if (page?.startsWith('access_token=')) return <Loading>Signing you in…</Loading>
  if (!page) return <Landing />
  if (page === 'privacy') return <Privacy />
  if (page === 'signup' || page === 'login' || page === 'reset') return <Auth key={page} mode={page} />
  if (store.loading) return store.problem ? null : <Loading>Opening your work…</Loading>
  if (page === 'survey') return <Survey next={id} />
  if (page === 'courses') return <Courses />
  if (page === 'settings') return <Settings />
  if (page === 'course') {
    const course = store.findCourse(id)
    if (course) {
      if (view === 'material' && id !== 'sample') return <Material course={course} />
      if (view === 'style') return <Style key={`${id}/${extra ?? ''}`} course={course} adding={extra === 'add'} />
      if (view === 'past') return <Past key={id} course={course} />
      if (view === 'exam') return <ExamPage key={id} course={course} />
      if (view === 'session') return <Session key={`${id}/${extra ?? ''}`} course={course} topicId={extra} />
      return <Course course={course} />
    }
  }
  return (
    <div className="space-y-4 py-8">
      <h1 className="text-3xl">We couldn’t find that page</h1>
      <p>It may have been removed, or you may need to log in first.</p>
      <LinkButton to="courses">Go to your courses</LinkButton>
    </div>
  )
}
