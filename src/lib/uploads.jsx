import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getFile, removePdfs } from './fileStore.js'
import { findTopics } from './material.js'
import { openFile, readPages } from './pdf.js'
import { useStore } from './store.jsx'

// Reads PDFs in the background, so students can use the rest of the app meanwhile.
// A file is read a part at a time and each part is saved, so its first topics are
// ready early and an interrupted file can carry on from where it stopped.
const PART = 30
const WAITS = [15, 30, 60] // seconds to wait when the AI is busy

const UploadContext = createContext(null)
export const useUploads = () => useContext(UploadContext)
export const isActive = (job) => job.state === 'waiting' || job.state === 'working'
class Stopped extends Error {}

export function UploadProvider({ children }) {
  const { commit, latest, keepPdf, user } = useStore()
  const [jobs, setJobs] = useState([])
  const stopped = useRef(new Set())
  const line = useRef(Promise.resolve())
  const jobsRef = useRef(jobs)
  jobsRef.current = jobs
  const busy = jobs.some(isActive)

  const update = useCallback((id, part) => setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...part } : j))), [])

  // The only way to lose work is to close the tab, so the browser asks first.
  useEffect(() => {
    if (!busy) return
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  // Another student's files must never carry on after a log out.
  const owner = user?.id ?? null
  useEffect(() => () => {
    jobsRef.current.forEach((j) => stopped.current.add(j.run))
    setJobs([])
  }, [owner])

  const read = useCallback(async (job) => {
    const course = () => latest().courses.find((c) => c.id === job.courseId)
    const material = () => course()?.materials.find((m) => m.id === job.id)
    let started = Boolean(material())
    const check = () => { if (stopped.current.has(job.run) || !course() || (started && !material())) throw new Stopped() }
    const say = (note) => { check(); update(job.id, { note }) }
    const patiently = async (work) => {
      for (let i = 0; ; i++) {
        check()
        try { return await work() } catch (err) {
          if (!err.busy || i === WAITS.length) throw err
          say(err.offline ? 'No connection. Trying again shortly…' : 'The AI is busy. Trying again shortly…')
          for (let s = 0; s < WAITS[i]; s++) { await new Promise((r) => setTimeout(r, 1000)); check() }
        }
      }
    }

    check()
    update(job.id, { state: 'working', note: 'Opening…' })
    let doc
    let keeping
    const warnings = []
    try {
      const file = job.file ?? await getFile(job.id).catch((err) => {
        console.error(err)
        throw new Error('We couldn’t get the original file. Remove this material and add the PDF again.')
      })
      doc = await openFile(file)
      check()
      if (!started) {
        await commit('addMaterial', { courseId: job.courseId, material: { id: job.id, title: job.name, text: '', kind: 'pdf', pageCount: doc.numPages, pagesRead: 0 }, topics: [] })
        started = true
      }
      if (job.file) {
        keeping = keepPdf(job.id, job.file).then(async (where) => {
          if (!material()) await removePdfs([job.id])
          return where
        }).catch((err) => { console.error(err); return null })
      }
      const total = doc.numPages
      const unread = []
      const unused = []
      const skipped = []
      for (let from = material().pagesRead ?? 0; from < total;) {
        const to = Math.min(total, from + PART)
        const part = await readPages(doc, from + 1, to, say, patiently)
        const found = await findTopics(part.text, job.id, (note) => say(`${note.replace(/…$/, '')} (pages ${from + 1} to ${to} of ${total})`), patiently)
        check()
        await commit('growMaterial', { courseId: job.courseId, materialId: job.id, from, to, topics: found.topics })
        unread.push(...part.unread)
        skipped.push(...part.skipped)
        unused.push(...found.unusedPages)
        update(job.id, { pagesRead: to })
        from = to
      }
      const topics = course().topics.filter((t) => t.materialId === job.id)
      if (!topics.length) {
        await commit('removeMaterial', { courseId: job.courseId, materialId: job.id, topicIds: [] })
        await keeping
        await removePdfs([job.id]).catch(console.error)
        throw new Error('We couldn’t find anything to teach in this PDF.')
      }
      const list = (pages) => (pages.length > 12 ? `${pages.slice(0, 12).join(', ')} and ${pages.length - 12} more` : pages.join(', '))
      if (skipped.length) warnings.push(`We skipped page ${list(skipped)}: contents, preface, index or references.`)
      if (unused.length) warnings.push(`Nothing was made from page ${list(unused)}.`)
      if (unread.length) warnings.push(`We couldn’t look at the pictures on page ${list(unread)}.`)
      if (keeping) {
        update(job.id, { note: 'Saving the original file…' })
        const where = await keeping
        if (where === 'device') warnings.push('The original file couldn’t be saved to your account (the limit is 50 MB), so its pages open on this device only, until you log out.')
        if (!where) warnings.push('The original file wasn’t saved, so cards will show its text instead of its pages.')
      }
      check()
      update(job.id, { state: 'done', warnings, note: `${topics.length} ${topics.length === 1 ? 'topic' : 'topics'}, ${topics.reduce((n, t) => n + t.parts.length, 0)} cards` })
    } catch (err) {
      if (err instanceof Stopped) return
      console.error(err)
      update(job.id, { state: 'failed', note: err.message })
    } finally {
      await doc?.loadingTask.destroy()
    }
  }, [commit, keepPdf, latest, update])

  // Files are read one after another. One that fails never stops the others.
  const enqueue = useCallback((job) => {
    const next = { warnings: [], pagesRead: 0, ...job, run: crypto.randomUUID(), state: 'waiting', note: 'Waiting for its turn' }
    setJobs((all) => (all.some((j) => j.id === next.id) ? all.map((j) => (j.id === next.id ? next : j)) : [...all, next]))
    line.current = line.current.then(() => read(next)).catch((err) => { if (!(err instanceof Stopped)) console.error(err) })
  }, [read])

  const value = useMemo(() => ({
    jobs, busy,
    addFiles: (courseId, files) => files.forEach((file) => enqueue({ id: crypto.randomUUID(), courseId, file, name: file.name.replace(/\.pdf$/i, '').slice(0, 120) || 'PDF' })),
    retry: enqueue,
    resume: (courseId, material) => {
      const old = jobsRef.current.find((j) => j.id === material.id)
      if (!old || !isActive(old)) enqueue({ id: material.id, courseId, file: old?.file ?? null, name: material.title, pagesRead: material.pagesRead })
    },
    stop: (job) => { stopped.current.add(job.run); setJobs((all) => all.filter((j) => j.id !== job.id)) },
    dismiss: (ids) => setJobs((all) => all.filter((j) => !ids.includes(j.id))),
  }), [jobs, busy, enqueue])
  return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>
}
