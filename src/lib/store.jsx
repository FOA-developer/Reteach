import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { SAMPLE_COURSE } from '../../shared/sample.js'
import { DEFAULT_PROFILE } from './engine.js'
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
    case 'topicStatus': return edit(value.courseId, (c) => ({ topics: c.topics.map((t) => (t.id === value.topicId ? { ...t, status: value.status } : t)) }))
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
    const next = apply(stateRef.current, { type, value })
    stateRef.current = next
    setState(next)
    const op = { type, value: type === 'profile' && user ? { ...value, userId: user.id } : value }
    queue.current = queue.current.then(() => repo.save(op, next)).then(() => setProblem(''), (err) => setProblem(err.message))
  }, [repo, user])

  const resetSample = useCallback(() => {
    sampleStore.clear()
    sampleRef.current = SAMPLE_COURSE
    setSample(SAMPLE_COURSE)
  }, [])

  const logOut = useCallback(async () => {
    await queue.current
    await supabase.auth.signOut()
  }, [])

  const deleteEverything = useCallback(async () => {
    await queue.current
    await repo.deleteEverything()
    await localRepo.deleteEverything()
    resetSample()
    stateRef.current = EMPTY
    setState(EMPTY)
    if (supabase && user) await supabase.auth.signOut({ scope: 'local' })
  }, [repo, resetSample, user])

  const value = {
    ...state, sample, user, recovering, loading, problem, change, resetSample, logOut, deleteEverything,
    accountsOn: Boolean(supabase),
    canAddCourses: !supabase || Boolean(user),
    retryLoad: () => { setProblem(''); setReload((n) => n + 1) },
    endRecovery: () => setRecovering(false),
    clearProblem: () => setProblem(''),
    findCourse: (id) => (id === 'sample' ? sample : state.courses.find((c) => c.id === id)),
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
