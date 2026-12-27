import { useStore } from '../lib/store.jsx'
import { LinkButton } from '../ui/ui.jsx'

export default function Landing() {
  const { profile, canAddCourses, user } = useStore()
  const start = !canAddCourses ? 'signup' : profile.surveyDone ? 'courses' : 'survey/courses'
  return (
    <div className="grid gap-10 pt-8 sm:pt-14">
      <div className="space-y-6">
        <h1 className="max-w-[17ch] text-4xl sm:text-6xl">You read it three times and it still didn’t stick.</h1>
        <p className="max-w-[52ch] text-xl">Bring your lecture notes and your lecturer’s past questions. When an explanation doesn’t land, you get a different one, and you finish with practice in your lecturer’s style.</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <LinkButton to={profile.surveyDone ? 'course/sample' : 'survey/sample'}>Try the sample course</LinkButton>
          <LinkButton kind="secondary" to={start}>{user ? 'Go to my courses' : 'Start with my notes'}</LinkButton>
        </div>
        <p className="text-soft">The sample is a Data Structures and Algorithms course, with diagrams, code and past questions. It needs no account.</p>
      </div>
      <figure className="rounded-lg border border-rule bg-sheet p-5 sm:p-7">
        <p className="text-soft line-through decoration-2">To relax an edge, set dist[v] to dist[u] + w if that is smaller.</p>
        <p className="my-4 text-lg font-bold"><span className="highlight">That one didn’t land, so here’s an example instead.</span></p>
        <p className="reading">The library is 6 minutes away. Then you learn the café is 1 minute away, and the library is 2 minutes from there. 1 + 2 beats 6, so you write 3. That is <strong>relaxing</strong> an edge.</p>
        <figcaption className="mt-4 text-soft">Every change is marked and explained, and every card shows which part of your notes it came from.</figcaption>
      </figure>
      <p className="max-w-[60ch]">Built first for students with ADHD, and useful to anyone who finds it hard to start, stay with it, or remember it. We never ask for a diagnosis.</p>
    </div>
  )
}
