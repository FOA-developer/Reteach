import { useEffect, useState } from 'react'

// Addresses look like #/course/abc. They work on any host with no extra setup.
const parse = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
export const go = (path) => { window.location.hash = `#/${path}` }

export function useRoute() {
  const [parts, setParts] = useState(parse)
  useEffect(() => {
    const update = () => { setParts(parse()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return parts
}
