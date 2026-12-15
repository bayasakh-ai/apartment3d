import { useEffect } from 'react'
import { DEFAULT_PROJECT } from '../content/site'
import { useT, type Key } from '../i18n'
import { VIEWER } from '../route'
import { useStore } from '../store'
import { IconBuilding, IconChat, IconClose, IconCube, IconGear, IconHeart, IconHome, IconInfo, IconMoon } from './icons'
import { Logo } from './Logo'

const ITEMS: { key: Key; href: string; icon: (p: { size?: number }) => React.ReactElement; tag?: string }[] = [
  { key: 'navHome', href: '#/', icon: IconHome },
  { key: 'navProject', href: `#/p/${DEFAULT_PROJECT.slug}`, icon: IconBuilding },
  { key: 'nav3dTour', href: VIEWER, icon: IconCube, tag: '3D' },
  { key: 'navSaved', href: '#/saved', icon: IconHeart },
  { key: 'navAbout', href: '#/about', icon: IconInfo },
  { key: 'navContact', href: '#/contact', icon: IconChat },
]

/** Glass drawer with every page, language, dark mode and settings. */
export function SideMenu({ hash }: { hash: string }) {
  const t = useT()
  const open = useStore((s) => s.menuOpen)
  const setOpen = useStore((s) => s.setMenuOpen)
  const saved = useStore((s) => s.saved.length)
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  const theme = useStore((s) => s.settings.theme)
  const setSettings = useStore((s) => s.setSettings)
  const openSettings = useStore((s) => s.setSettingsOpen)

  // close on navigation and on Escape
  useEffect(() => setOpen(false), [hash, setOpen])
  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [open, setOpen])

  if (!open) return null
  const current = (href: string) =>
    href === '#/' ? hash === '' || hash === '#/' || hash === '#' : href === VIEWER ? hash.startsWith(VIEWER) : hash === href || hash.startsWith(href + '?')
  return (
    <div className="drawer-backdrop" onClick={() => setOpen(false)}>
      <aside className="drawer" role="dialog" aria-label={t('navMenu')} onClick={(e) => e.stopPropagation()}>
        <header>
          <Logo size={24} />
          <button className="round-btn" onClick={() => setOpen(false)} aria-label={t('close')}>
            <IconClose size={20} />
          </button>
        </header>
        <nav className="drawer-nav">
          {ITEMS.map((it) => (
            <a key={it.key} href={it.href} className={current(it.href) ? 'on' : ''}>
              <it.icon size={20} />
              <span>{t(it.key)}</span>
              {it.key === 'navSaved' && saved > 0 && <i className="pill-count">{saved}</i>}
              {it.tag && <i className="pill-tag">{it.tag}</i>}
            </a>
          ))}
        </nav>
        <a className="btn primary block-btn" href="#/contact">
          {t('listProject')}
        </a>
        <div className="drawer-foot">
          <div className="drawer-row">
            <span>{t('language')}</span>
            <div className="lang-seg">
              {(['mn', 'en'] as const).map((l) => (
                <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
                  {l === 'mn' ? 'МН' : 'EN'}
                </button>
              ))}
            </div>
          </div>
          <label className="drawer-row switch-row">
            <span>
              <IconMoon size={18} /> {t('darkMode')}
            </span>
            <input type="checkbox" checked={theme === 'dark'} onChange={(e) => setSettings({ theme: e.target.checked ? 'dark' : 'light' })} />
            <i className="sw" />
          </label>
          <button className="drawer-row" onClick={() => openSettings(true)}>
            <span>
              <IconGear size={18} /> {t('navSettings')}
            </span>
            <span className="muted">›</span>
          </button>
        </div>
      </aside>
    </div>
  )
}
