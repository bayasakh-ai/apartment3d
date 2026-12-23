import { DEFAULT_PROJECT } from '../content/site'
import { useT } from '../i18n'
import { VIEWER } from '../route'
import { useStore } from '../store'
import { IconBuilding, IconChat, IconCube, IconHeart, IconMenu, IconPano } from './icons'
import { Logo, ProjectMark } from './Logo'
import { useL } from './useL'

const PROJECT = `#/p/${DEFAULT_PROJECT.slug}`

/**
 * The site has two audiences: developers (the Bayasakh3D pages: #/, #/about, #/contact) and
 * buyers (the project showroom: #/p/…, #/saved). Each gets its own header.
 */
export const isShowroom = (h: string) => h.startsWith('#/p/') || h.startsWith('#/saved')

export const NAV = {
  demo: { mn: 'Демо төсөл', en: 'Demo project' },
  how: { mn: 'Хэрхэн ажилладаг', en: 'How it works' },
  about: { mn: 'Бидний тухай', en: 'About' },
  contact: { mn: 'Холбогдох', en: 'Contact' },
  apartments: { mn: 'Орон сууц', en: 'Apartments' },
  tours: { mn: '360° аялал', en: '360° tours' },
  mortgage: { mn: 'Тооцоолуур', en: 'Calculator' },
  book: { mn: 'Уулзалт товлох', en: 'Book a meeting' },
  talk: { mn: 'Танилцуулга авах', en: 'Book a demo' },
  home: { mn: 'Төсөл', en: 'Project' },
}

type Link = { href: string; label: { mn: string; en: string }; on: (h: string) => boolean }

const PRODUCT_LINKS: Link[] = [
  { href: PROJECT, label: NAV.demo, on: () => false },
  { href: '#/how', label: NAV.how, on: () => false },
  { href: '#/about', label: NAV.about, on: (h) => h.startsWith('#/about') },
  { href: '#/contact', label: NAV.contact, on: (h) => h.startsWith('#/contact') },
]

const SHOWROOM_LINKS: Link[] = [
  { href: `${PROJECT}/apartments`, label: NAV.apartments, on: () => false },
  { href: `${PROJECT}/tours`, label: NAV.tours, on: () => false },
  { href: `${PROJECT}/mortgage`, label: NAV.mortgage, on: () => false },
  { href: `${PROJECT}/contact`, label: NAV.contact, on: () => false },
]

export function navLinks(h: string) {
  return isShowroom(h) ? SHOWROOM_LINKS : PRODUCT_LINKS
}

export function LangSwitch() {
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  return (
    <div className="lang" role="group" aria-label="Language">
      {(['mn', 'en'] as const).map((l) => (
        <button key={l} type="button" className={lang === l ? 'on' : ''} aria-pressed={lang === l} onClick={() => setLang(l)}>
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
    <button type="button" className={`icon-btn ${className}`} onClick={() => setMenuOpen(true)} aria-label={t('navMenu')}>
      <IconMenu size={22} />
    </button>
  )
}

function SavedButton() {
  const t = useT()
  const n = useStore((s) => s.saved.length)
  // an empty heart says nothing: it appears once something is saved
  if (!n) return null
  return (
    <a className="icon-btn" href="#/saved" aria-label={`${t('navSaved')} (${n})`} title={t('navSaved')}>
      <IconHeart size={20} />
      <span className="count">{n}</span>
    </a>
  )
}

/** One line under a heavy ink rule: the wordmark, the pages, the language and one action. */
export function SiteHeader({ hash }: { hash: string }) {
  const l = useL()
  const showroom = isShowroom(hash)
  return (
    <header className="masthead">
      <div className="container masthead-row">
        <MenuButton className="m-only" />
        {showroom ? <ProjectMark /> : <Logo />}
        <nav className="masthead-links d-only" aria-label="Main">
          {navLinks(hash).map((x) => (
            <a key={x.href} href={x.href} aria-current={x.on(hash) ? 'page' : undefined}>
              {l(x.label)}
            </a>
          ))}
        </nav>
        <div className="masthead-end">
          <LangSwitch />
          {showroom && <SavedButton />}
          <a className="btn primary sm d-only" href={showroom ? `${PROJECT}/contact` : '#/contact'}>
            {l(showroom ? NAV.book : NAV.talk)}
          </a>
        </div>
      </div>
    </header>
  )
}

/** Phones, in the showroom only: the four places a buyer goes, on one ruled bar. */
export function TabBar({ hash }: { hash: string }) {
  const l = useL()
  const t = useT()
  const n = useStore((s) => s.saved.length)
  if (!isShowroom(hash)) return null
  const tabs = [
    { href: PROJECT, label: NAV.home, icon: IconBuilding, on: hash === PROJECT || hash.startsWith(`${PROJECT}/apartments`) || hash.startsWith(`${PROJECT}/mortgage`) },
    { href: VIEWER, label: { mn: '3D', en: '3D' }, icon: IconCube, on: hash.startsWith(VIEWER) },
    { href: `${PROJECT}/tours`, label: { mn: '360°', en: '360°' }, icon: IconPano, on: hash.startsWith(`${PROJECT}/tours`) },
    { href: '#/saved', label: { mn: t('navSaved'), en: t('navSaved') }, icon: IconHeart, on: hash.startsWith('#/saved'), count: n },
    { href: `${PROJECT}/contact`, label: NAV.contact, icon: IconChat, on: hash.startsWith(`${PROJECT}/contact`) },
  ]
  return (
    <nav className="tabbar" aria-label="Showroom">
      {tabs.map((it) => (
        <a key={it.href} href={it.href} className={it.on ? 'on' : ''} aria-current={it.on ? 'page' : undefined}>
          <span className="tab-ico">
            <it.icon size={20} />
            {!!it.count && <span className="count">{it.count}</span>}
          </span>
          <small>{l(it.label)}</small>
        </a>
      ))}
    </nav>
  )
}
