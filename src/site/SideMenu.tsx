import { useEffect } from 'react'
import { DEFAULT_PROJECT } from '../content/site'
import { useT } from '../i18n'
import { VIEWER } from '../route'
import { useStore } from '../store'
import { IconClose } from './icons'
import { LangSwitch, NAV, isShowroom, navLinks } from './Nav'
import { useL } from './useL'

const TX = {
  forBuyers: { mn: 'Худалдан авагчдад', en: 'For buyers' },
  forDevelopers: { mn: 'Барилгын компаниудад', en: 'For developers' },
}

/** Phones: every page of the current part of the site, the other part, language and settings. */
export function SideMenu({ hash }: { hash: string }) {
  const t = useT()
  const l = useL()
  const open = useStore((s) => s.menuOpen)
  const setOpen = useStore((s) => s.setMenuOpen)
  const openSettings = useStore((s) => s.setSettingsOpen)
  const showroom = isShowroom(hash)

  useEffect(() => setOpen(false), [hash, setOpen])
  useEffect(() => {
    if (!open) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [open, setOpen])

  if (!open) return null
  const project = `#/p/${DEFAULT_PROJECT.slug}`
  return (
    <div className="drawer-backdrop" onClick={() => setOpen(false)}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={t('navMenu')} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <span className="wordmark">{showroom ? l(DEFAULT_PROJECT.name) : 'Bayasakh3D'}</span>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={t('close')}>
            <IconClose size={22} />
          </button>
        </div>
        <nav className="drawer-nav" aria-label={t('navMenu')}>
          {showroom && <a href={project}>{l(NAV.home)}</a>}
          {showroom && <a href={VIEWER}>{t('open3d')}</a>}
          {navLinks(hash).map((x) => (
            <a key={x.href} href={x.href}>
              {l(x.label)}
            </a>
          ))}
          {showroom && <a href="#/saved">{t('navSaved')}</a>}
        </nav>
        <a className="btn primary block" href={showroom ? `${project}/contact` : '#/contact'}>
          {l(showroom ? NAV.book : NAV.talk)}
        </a>
        <div className="drawer-foot">
          <a className="drawer-switch" href={showroom ? '#/' : project}>
            {l(showroom ? TX.forDevelopers : TX.forBuyers)}
          </a>
          <div className="drawer-row">
            <span>{t('language')}</span>
            <LangSwitch />
          </div>
          <button type="button" className="drawer-row" onClick={() => openSettings(true)}>
            <span>{t('navSettings')}</span>
          </button>
        </div>
      </aside>
    </div>
  )
}
