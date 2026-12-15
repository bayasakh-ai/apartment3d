import type { L } from '../content/site'
import { useStore } from '../store'

/** Pick the current language from a { mn, en } text. */
export function useL() {
  const lang = useStore((s) => s.lang)
  return (x: L) => x[lang]
}
