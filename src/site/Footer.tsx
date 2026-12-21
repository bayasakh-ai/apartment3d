import { DEFAULT_PROJECT, PRODUCT } from '../content/site'
import { useT } from '../i18n'
import { VIEWER } from '../route'
import { NAV } from './Nav'
import { SocialIcon } from './icons'
import { useL } from './useL'

const TX = {
  closing: { mn: 'Байраа баригдахаас нь өмнө харуулна.', en: 'Show the home before it is built.' },
  showroomBy: { mn: '3D танхимыг Bayasakh3D бүтээв', en: '3D showroom by Bayasakh3D' },
  sample: { mn: 'Жишээ төсөл: нэр, холбоо барих мэдээлэл нь жишээ.', en: 'Demo project: its names and contacts are samples.' },
}

/** Bayasakh3D pages: the wordmark large over the links. */
export function SiteFooter() {
  const t = useT()
  const l = useL()
  const c = PRODUCT.contact
  return (
    <footer className="site-footer">
      <div className="container">
        <p className="footer-mast">Bayasakh3D</p>
        <div className="footer-cols">
          <p className="footer-line">{l(TX.closing)}</p>
          <nav aria-label="Footer">
            <a href={`#/p/${DEFAULT_PROJECT.slug}`}>{l(NAV.demo)}</a>
            <a href="#/how">{l(NAV.how)}</a>
            <a href="#/about">{l(NAV.about)}</a>
            <a href="#/contact">{l(NAV.contact)}</a>
          </nav>
          <div className="footer-contact">
            {c.phone && <a href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
            <span>{l(c.address)}</span>
            {PRODUCT.socials.length > 0 && (
              <span className="socials">
                {PRODUCT.socials.map((s) => (
                  <a key={s.name} href={s.url} target="_blank" rel="noreferrer" aria-label={s.name}>
                    <SocialIcon name={s.name} />
                  </a>
                ))}
              </span>
            )}
          </div>
        </div>
        <div className="footer-legal">
          <span>
            © {new Date().getFullYear()} {PRODUCT.name}. {t('rights')}
          </span>
          <a href="#/admin">{t('staffLogin')}</a>
        </div>
      </div>
    </footer>
  )
}

/** Showroom pages: the project and its developer, with Bayasakh3D credited. */
export function ShowroomFooter() {
  const t = useT()
  const l = useL()
  const p = DEFAULT_PROJECT
  const c = p.developer.contact
  return (
    <footer className="site-footer showroom">
      <div className="container">
        <p className="footer-mast">{l(p.name)}</p>
        <div className="footer-cols">
          <div>
            <p className="footer-line">{p.developer.name}</p>
            {p.slug === 'sample' && <p className="footer-note">{l(TX.sample)}</p>}
          </div>
          <nav aria-label="Footer">
            <a href={`#/p/${p.slug}/apartments`}>{l(NAV.apartments)}</a>
            <a href={VIEWER}>{t('open3d')}</a>
            <a href={`#/p/${p.slug}/tours`}>{l(NAV.tours)}</a>
            <a href={`#/p/${p.slug}/mortgage`}>{l(NAV.mortgage)}</a>
            <a href="#/saved">{t('navSaved')}</a>
          </nav>
          <div className="footer-contact">
            {c.phone && <a href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
            <span>{l(c.address)}</span>
            <span>{l(c.hours)}</span>
          </div>
        </div>
        <div className="footer-legal">
          <a href="#/">{l(TX.showroomBy)}</a>
          <a href="#/admin">{t('staffLogin')}</a>
        </div>
      </div>
    </footer>
  )
}
