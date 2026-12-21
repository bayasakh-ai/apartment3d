import { useEffect } from 'react'

/**
 * Pages answer short addresses for their sections (#/how, #/p/sample/tours …): when the address
 * matches, scroll that section to the top of the page.
 */
export function useSectionScroll(map: Record<string, string>) {
  useEffect(() => {
    const go = () => {
      const id = map[window.location.hash]
      if (!id) return
      // wait a frame so the section exists and the page has its height
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
    }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
    // the map is a constant per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
