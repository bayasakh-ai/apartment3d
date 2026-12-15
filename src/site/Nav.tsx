import { DEFAULT_PROJECT } from '../content/site'
import { useT, type Key } from '../i18n'
import { VIEWER } from '../route'
import { useStore } from '../store'
import { IconBuilding, IconChat, IconCube, IconHeart, IconHome, IconMenu } from './icons'
import { Logo } from './Logo'

const PROJECT = `#/p/${DEFAULT_PROJECT.slug}`
const isHome = (h: string) => h === '' || h === '#' || h === '#/'

const LINKS: { key: Key; href: string; active: (h: string) => boolean }[] = [
  { key: 'navHome', href: '#/', active: isHome },
  { key: 'navProject', href: PROJECT, active: (h) => h === PROJECT },
  { key: 'nav3dTour', href: VIEWER, active: (h) => h.startsWith(VIEWER) },
  { key: 'navAbout', href: '#/about', active: (h) => h.startsWith('#/about') },
  { key: 'navContact', href: '#/contact', active: (h) => h.startsWith('#/contact') },
]

function LangSwitch() {
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  return (
    <div className="lang-seg" role="group" aria-label="Language">
      {(['mn', 'en'] as const).map((l) => (
        <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
          {l === 'mn' ? 'МН' : 'EN'}
        </button>
      ))}
    </div>
  )
}

export function MenuButton({ className = '' }: { className?: string }) {
  const t = useT()
  const setMenuOpen = useStore((s) => s.setMenuOpen)
  return (
    <button className={`round-btn ${className}`} onClick={() => setMenuOpen(true)} aria-label={t('navMenu')}>
      <IconMenu size={20} />
    </button>
  )
}

function SavedButton() {
  const t = useT()
  const n = useStore((s) => s.saved.length)
  return (
    <a className="round-btn" href="#/saved" aria-label={t('navSaved')}>
      <IconHeart size={20} />
      {n > 0 && <i className="count">{n}</i>}
    </a>
  )
}

/** Desktop: a floating glass pill across the top. Phones: logo bar on content pages. */
export function SiteHeader({ hash }: { hash: string }) {
  const t = useT()
  return (
    <header className="hnav">
      <div className="hnav-pill">
        <MenuButton className="m-only" />
        <Logo />
        <nav className="hnav-links d-only">
          {LINKS.map((l) => (
            <a key={l.key} href={l.href} className={l.active(hash) ? 'on' : ''} aria-current={l.active(hash) ? 'page' : undefined}>
              {t(l.key)}
            </a>
          ))}
        </nav>
        <div className="hnav-right">
          <LangSwitch />
          <span className="d-only">
            <SavedButton />
          </span>
          <MenuButton className="d-only" />
          <a className="btn primary sm cta d-only" href="#/contact">
            {t('bookTour')}
          </a>
        </div>
      </div>
    </header>
  )
}

const TABS: { key: Key; href: string; icon: (p: { size?: number }) => React.ReactElement; active: (h: string) => boolean; center?: boolean }[] = [
  { key: 'navHome', href: '#/', icon: IconHome, active: (h) => isHome(h) || h.startsWith('#/about') },
  { key: 'navProject', href: PROJECT, icon: IconBuilding, active: (h) => h === PROJECT },
  { key: 'nav3dTour', href: VIEWER, icon: IconCube, active: (h) => h.startsWith(VIEWER), center: true },
  { key: 'navSaved', href: '#/saved', icon: IconHeart, active: (h) => h.startsWith('#/saved') },
  { key: 'navContact', href: '#/contact', icon: IconChat, active: (h) => h.startsWith('#/contact') },
]

/** Phones: floating glass tab bar with a raised 3D button in the middle. */
export function TabBar({ hash }: { hash: string }) {
  const t = useT()
  const n = useStore((s) => s.saved.length)
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((it) => {
        const on = it.active(hash)
        return (
          <a key={it.key} href={it.href} className={`${it.center ? 'tab-3d' : 'tab'}${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} aria-label={t(it.key)}>
            <span className="tab-ico">
              <it.icon size={it.center ? 24 : 21} />
              {it.key === 'navSaved' && n > 0 && <i className="count">{n}</i>}
            </span>
            {!it.center && <small>{t(it.key)}</small>}
          </a>
        )
      })}
    </nav>
  )
}
