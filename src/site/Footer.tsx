import { DEFAULT_PROJECT, PRODUCT } from '../content/site'
import { useT } from '../i18n'
import { VIEWER } from '../route'
import { IconMail, IconPhone, IconPin, SocialIcon } from './icons'
import { Logo } from './Logo'
import { useL } from './useL'

export function SiteFooter() {
  const t = useT()
  const l = useL()
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <Logo size={24} />
          <p className="muted">{l(PRODUCT.tagline)}</p>
          <div className="socials">
            {PRODUCT.socials.map((s) => (
              <a key={s.name} href={s.url} target="_blank" rel="noreferrer" aria-label={s.name}>
                <SocialIcon name={s.name} />
              </a>
            ))}
          </div>
        </div>
        <nav>
          <a href="#/">{t('navHome')}</a>
          <a href={`#/p/${DEFAULT_PROJECT.slug}`}>{l(DEFAULT_PROJECT.name)}</a>
          <a href={VIEWER}>{t('open3d')}</a>
          <a href="#/saved">{t('navSaved')}</a>
          <a href="#/about">{t('navAbout')}</a>
          <a href="#/contact">{t('contactUs')}</a>
        </nav>
        <div className="footer-contact">
          <a href={`tel:${PRODUCT.contact.phone.replace(/\s/g, '')}`}>
            <IconPhone size={16} /> {PRODUCT.contact.phone}
          </a>
          <a href={`mailto:${PRODUCT.contact.email}`}>
            <IconMail size={16} /> {PRODUCT.contact.email}
          </a>
          <span>
            <IconPin size={16} /> {l(PRODUCT.contact.address)}
          </span>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} {PRODUCT.name}. {t('rights')}
        </span>
        <a href="#/admin">{t('staffLogin')}</a>
      </div>
    </footer>
  )
}
