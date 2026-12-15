import { DEFAULT_PROJECT } from '../content/site'
import { useT, type Key } from '../i18n'
import { VIEWER } from '../route'
import { useStore } from '../store'
import { IconBuilding, IconChat, IconCube, IconGear, IconHome } from './icons'

type Item = { key: Key; href?: string; icon: (p: { size?: number }) => React.ReactElement; active: (h: string) => boolean }
const PROJECT = `#/p/${DEFAULT_PROJECT.slug}`

const ITEMS: Item[] = [
  { key: 'navHome', href: '#/', icon: IconHome, active: (h) => h === '' || h === '#' || h === '#/' || h === '#/about' },
  { key: 'navProject', href: PROJECT, icon: IconBuilding, active: (h) => h === PROJECT },
  { key: 'nav3d', href: VIEWER, icon: IconCube, active: (h) => h.startsWith(VIEWER) },
  { key: 'navContact', href: '#/contact', icon: IconChat, active: (h) => h === '#/contact' },
  { key: 'navSettings', icon: IconGear, active: () => false },
]

/** Floating navigation: a bottom tab bar on phones, a floating side rail on desktop (Instagram-style). */
export function FloatingNav({ hash }: { hash: string }) {
  const t = useT()
  const open = useStore((s) => s.settingsOpen)
  const setOpen = useStore((s) => s.setSettingsOpen)
  return (
    <nav className="fnav" aria-label="Main">
      {ITEMS.map((it) => {
        const on = it.key === 'navSettings' ? open : it.active(hash)
        const content = (
          <>
            <it.icon />
            <span>{t(it.key)}</span>
          </>
        )
        return it.href ? (
          <a key={it.key} href={it.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            {content}
          </a>
        ) : (
          <button key={it.key} className={on ? 'on' : ''} onClick={() => setOpen(!open)}>
            {content}
          </button>
        )
      })}
    </nav>
  )
}
