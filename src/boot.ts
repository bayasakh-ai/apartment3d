// Start-up: find out which project the address points at and load it (texts + 3D model) before the
// app itself is loaded, because the app's building data is computed once when its modules load.
import { BUILT_IN_SLUGS, DEFAULT_PROJECT, addProjects, setActiveProject, type Project } from './content/site'
import { unpack } from './data/pack'

const ADMIN_PROJECT_KEY = 'apt3d-admin-project'
const slugOf = (hash: string) => /^#\/p\/([a-z0-9-]{2,40})(?:\/|$)/.exec(hash)?.[1] ?? null

async function getJSON<T>(url: string, ms = 4000, headers: Record<string, string> = {}): Promise<T | null> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), ms)
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json', ...headers }, cache: 'no-store' })
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null
    return (await r.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function adminProject(): string | null {
  try {
    return localStorage.getItem(ADMIN_PROJECT_KEY)
  } catch {
    return null
  }
}
export function setAdminProject(slug: string) {
  try {
    localStorage.setItem(ADMIN_PROJECT_KEY, slug)
  } catch {
    /* ignore */
  }
}

export async function boot() {
  const hash = window.location.hash
  const isAdmin = hash.startsWith('#/admin')
  const want = slugOf(hash) ?? (isAdmin ? adminProject() : null)
  const token = (() => {
    try {
      return localStorage.getItem('apt3d-admin-token') ?? ''
    } catch {
      return ''
    }
  })()

  const [list, one] = await Promise.all([
    getJSON<{ projects: Project[] }>('/api/projects', 2500),
    want && !BUILT_IN_SLUGS.includes(want)
      ? getJSON<{ project: Project; model: string | null }>(`/api/projects/${want}`, 8000, token ? { authorization: `Bearer ${token}` } : {})
      : Promise.resolve(null),
  ])
  if (list?.projects) addProjects(list.projects)
  if (one?.project) {
    let model: unknown = null
    try {
      model = one.model ? await unpack(one.model) : null
    } catch {
      model = null
    }
    setActiveProject(one.project, model)
  } else if (want && BUILT_IN_SLUGS.includes(want)) {
    setActiveProject(DEFAULT_PROJECT, null)
  }

  // opening another project means another 3D model: reload so everything is rebuilt for it
  const active = DEFAULT_PROJECT.slug
  window.addEventListener('hashchange', () => {
    const s = slugOf(window.location.hash)
    if (s && s !== active) window.location.reload()
  })
}
