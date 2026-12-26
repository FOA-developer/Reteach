import { isActive, useUploads } from '../lib/uploads.jsx'
import { Button } from './ui.jsx'

// One quiet line under the header while files are read on other pages.
export default function UploadStatus({ hideFor }) {
  const { jobs, dismiss } = useUploads()
  const shown = jobs.filter((j) => j.courseId !== hideFor)
  if (!shown.length) return null
  const active = shown.filter(isActive)
  const current = active.find((j) => j.state === 'working') ?? active[0]
  const failed = shown.filter((j) => j.state === 'failed')
  const main = current ?? failed[0] ?? shown[0]
  const headline = current ? `Reading ${current.name}${active.length > 1 ? ` and ${active.length - 1} more` : ''}`
    : failed.length ? `${failed[0].name} stopped before the end`
      : shown.length === 1 ? `${main.name} is ready` : `${shown.length} files are ready`
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 rounded-md border border-rule bg-sheet px-4 py-2">
      <div className="min-w-0 flex-1">
        <p role="status" className="font-bold break-words">{headline}</p>
        {current && <p className="text-base text-soft tabular-nums">{current.note}</p>}
      </div>
      <a className="py-2 font-bold text-pen underline underline-offset-4" href={`#/course/${main.courseId}${current || failed.length ? '/material' : ''}`}>{current ? 'See progress' : failed.length ? 'Look at it' : 'See the topics'}</a>
      {!current && <Button kind="quiet" className="!px-1" onClick={() => dismiss(shown.map((j) => j.id))}>Dismiss</Button>}
    </div>
  )
}
