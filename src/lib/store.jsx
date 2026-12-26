import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { SAMPLE_COURSE } from '../../shared/sample.js'
import { picturesIn, withoutListTopics } from '../../shared/source.js'
import { DEFAULT_PROFILE } from './engine.js'
import { clearDevice, removeAllPdfs, removePdfs, removePictures, savePdf } from './fileStore.js'
import { cloudRepo, localRepo, sampleStore } from './repo.js'
import { supabase } from './supabase.js'

const StoreContext = createContext(null)
export const useStore = () => useContext(StoreContext)

const EMPTY = { profile: { ...DEFAULT_PROFILE }, courses: [] }

// Applies one change to the data held in memory.
function apply(state, { type, value }) {
  const edit = (id, change) => ({ ...state, courses: state.courses.map((c) => (c.id === id ? { ...c, ...change(c) } : c)) })
  switch (type) {
    case 'profile': return { ...state, profile: value }
    case 'addCourse': return { ...state, courses: [...state.courses, value] }
    case 'editCourse': return edit(value.id, () => value)
    case 'removeCourse': return { ...state, courses: state.courses.filter((c) => c.id !== value.id) }
    case 'addMaterial': return edit(value.courseId, (c) => ({ materials: [...c.materials, value.material], topics: [...c.topics, ...value.topics] }))
    case 'growMaterial': return edit(value.courseId, (c) => ({ materials: c.materials.map((m) => (m.id === value.materialId ? { ...m, pagesRead: value.to } : m)), topics: [...c.topics, ...value.topics] }))
    case 'removeMaterial': return edit(value.courseId, (c) => ({ materials: c.materials.filter((m) => m.id !== value.materialId), topics: c.topics.filter((t) => !value.topicIds.includes(t.id)) }))
    case 'topicStatus': return edit(value.courseId, (c) => ({ topics: c.topics.map((t) => (t.id === value.topicId ? { ...t, status: value.status, progress: value.progress } : t)) }))
    case 'style': return edit(value.courseId, () => ({ pastQuestions: value.text, style: value.style }))
    case 'session': return edit(value.courseId, (c) => ({ sessions: [...c.sessions, value.session] }))
    default: throw new Error(`Unknown change: ${type}`)
  }
}

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null)
  const [recovering, setRecovering] = useState(false)
  const [authReady, setAuthReady] = useState(!supabase)
  const [state, setState] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [sample, setSample] = useState(() => sampleStore.load() ?? SAMPLE_COURSE)
  const [problem, setProblem] = useState('')
  const [reload, setReload] = useState(0)

  // Refs hold the newest data, so two quick changes never overwrite each other.
  const stateRef = useRef(state)
  const sampleRef = useRef(sample)
  const queue = useRef(Promise.resolve())

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') setRecovering(false)
      setUser((old) => (old?.id === session?.user?.id ? old : session?.user ?? null))
      setAuthReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Guests on a site with accounts keep their survey answers in the browser.
  const repo = useMemo(() => (supabase && user ? cloudRepo(supabase) : localRepo), [user])

  useEffect(() => {
    if (!authReady) return
    let current = true
    setLoading(true)
    repo.load().then(async (loaded) => {
      // Carry a guest's survey answers into a brand new account.
      if (user && !loaded.profile.surveyDone) {
        const guest = (await localRepo.load()).profile
        if (guest.surveyDone) {
          loaded = { ...loaded, profile: guest }
          await repo.save({ type: 'profile', value: { ...guest, userId: user.id } })
        }
      }
      if (!current) return
      // Counts what was hidden, so new topics still get a later position.
      loaded = { ...loaded, courses: loaded.courses.map((c) => { const topics = withoutListTopics(c.topics); return { ...c, topics, hidden: c.topics.length - topics.length } }) }
      stateRef.current = loaded
      setState(loaded)
      setLoading(false)
    }).catch((err) => {
      if (!current) return
      console.error(err)
      setProblem('We couldn’t load your work. Check your connection and try again.')
    })
    return () => { current = false }
  }, [authReady, repo, user, reload])

  // New topics go after the ones already there.
  const withOffset = (value) => {
    const course = stateRef.current.courses.find((c) => c.id === value.courseId)
    return { ...value, offset: (course?.topics.length ?? 0) + (course?.hidden ?? 0) }
  }

  // Saves first and shows after. Background reading needs to know a part is safe
  // before it moves on. Throws if it could not be saved.
  const commit = useCallback((type, value) => {
    const work = queue.current.then(async () => {
      const full = withOffset(value)
      await repo.save({ type, value: full }, apply(stateRef.current, { type, value: full }))
      // Worked out again, because other changes may have happened while saving.
      stateRef.current = apply(stateRef.current, { type, value: full })
      setState(stateRef.current)
    })
    queue.current = work.catch(() => {})
    return work
  }, [repo])
  const latest = useCallback(() => stateRef.current, [])

  // Changes show at once and are saved in order in the background.
  const change = useCallback((type, value) => {
    const courseId = value.courseId ?? value.id
    if (courseId === 'sample') {
      const next = apply({ ...EMPTY, courses: [sampleRef.current] }, { type, value }).courses[0]
      sampleRef.current = next
      setSample(next)
      try { sampleStore.save(next) } catch (err) { setProblem(err.message) }
      return
    }
    if (type === 'addMaterial') value = withOffset(value)
    const removed = type === 'removeCourse' ? stateRef.current.courses.find((c) => c.id === courseId)?.materials.filter((m) => m.kind === 'pdf').map((m) => m.id) : type === 'removeMaterial' ? [value.materialId] : []
    if (removed?.length) removePdfs(removed).catch((err) => console.error('file not removed:', err))
    // Pictures go when their course goes, or when their page is taken out of the past questions.
    if (type === 'removeCourse' || type === 'style') {
      const kept = new Set(type === 'style' ? picturesIn(value.text) : [])
      const gone = picturesIn(stateRef.current.courses.find((c) => c.id === courseId)?.pastQuestions ?? '').filter((id) => !kept.has(id))
      removePictures(gone).catch((err) => console.error('pictures not removed:', err))
    }
    const next = apply(stateRef.current, { type, value })
    stateRef.current = next
    setState(next)
    const op = { type, value: type === 'profile' && user ? { ...value, userId: user.id } : value }
    queue.current = queue.current.then(() => repo.save(op, next)).then(() => setProblem(''), (err) => setProblem(err.message))
  }, [repo, user])

  // The lecture still works without its original file, so a failed upload is only a warning.
  const keepPdf = useCallback(async (id, file) => {
    try { return await savePdf(id, file) } catch (err) { console.error('file not saved:', err); return null }
  }, [])

  const resetSample = useCallback(() => {
    sampleStore.clear()
    sampleRef.current = SAMPLE_COURSE
    setSample(SAMPLE_COURSE)
  }, [])

  const logOut = useCallback(async () => {
    await queue.current
    await clearDevice().catch(console.error)
    await supabase.auth.signOut()
  }, [])

  const deleteEverything = useCallback(async () => {
    await queue.current
    // Files go first, while the login that owns them still exists.
    try { await removeAllPdfs() } catch (err) {
      console.error(err)
      throw new Error('We couldn’t delete your PDFs, so nothing else was deleted. Please try again.')
    }
    await repo.deleteEverything()
    await localRepo.deleteEverything()
    resetSample()
    stateRef.current = EMPTY
    setState(EMPTY)
    if (supabase && user) await supabase.auth.signOut({ scope: 'local' })
  }, [repo, resetSample, user])

  const value = {
    ...state, sample, user, recovering, loading, problem, change, commit, latest, keepPdf, resetSample, logOut, deleteEverything,
    accountsOn: Boolean(supabase),
    canAddCourses: !supabase || Boolean(user),
    retryLoad: () => { setProblem(''); setReload((n) => n + 1) },
    endRecovery: () => setRecovering(false),
    clearProblem: () => setProblem(''),
    findCourse: (id) => (id === 'sample' ? sample : state.courses.find((c) => c.id === id)),
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
