import { DEFAULT_PROJECT, PRODUCT, PROJECTS } from '../../content/site'
import { BUILDINGS, forSale, formatMNT } from '../../data/building'
import { useT } from '../../i18n'
import { VIEWER } from '../../route'
import { useStore } from '../../store'
import { ContactForm } from '../ContactForm'
import { SiteFooter } from '../Footer'
import { IconArrow } from '../icons'
import { useL } from '../useL'

const TX = {
  how: { mn: 'Хэрхэн ажилладаг вэ', en: 'How it works' },
  features: { mn: 'Боломжууд', en: 'Features' },
  projects: { mn: 'Төслүүд', en: 'Projects' },
  forDev: { mn: 'Барилгын компаниудад', en: 'For developers' },
  talk: { mn: 'Танилцуулга авах', en: 'Book a demo' },
  available: { mn: '{n} айл худалдаалагдаж байна', en: '{n} apartments for sale' },
  from: { mn: '{p}-өөс', en: 'from {p}' },
  seeProject: { mn: 'Төсөлтэй танилцах', en: 'View project' },
  coming: { mn: 'Удахгүй', en: 'Coming soon' },
  forBuyers: { mn: 'Худалдан авагчдад', en: 'For buyers' },
}

export function HomePage() {
  const t = useT()
  const l = useL()
  const lang = useStore((s) => s.lang)
  useStore((s) => s.dataVersion)
  const units = BUILDINGS.flatMap((b) => b.units).filter(forSale)
  const free = units.filter((u) => u.status === 'available')
  const minPrice = free.length ? Math.min(...free.map((u) => u.price)) : 0

  return (
    <div className="page">
      <section className="hero-card">
        <span className="blob harbor" />
        <span className="blob brass" />
        <div className="hero-text">
          <p className="eyebrow">{TX.forBuyers[lang]}</p>
          <h1>{l(PRODUCT.tagline)}</h1>
          <p className="lead">{l(PRODUCT.intro)}</p>
          <div className="hero-cta">
            <a className="btn primary" href={VIEWER}>
              {t('open3d')} <IconArrow size={18} />
            </a>
            <a className="btn glass" href="#for-developers" onClick={(e) => { e.preventDefault(); document.getElementById('for-developers')?.scrollIntoView({ behavior: 'smooth' }) }}>
              {TX.forDev[lang]}
            </a>
          </div>
        </div>
        <a className="hero-shot" href={VIEWER} aria-label={t('open3d')}>
          <img src={DEFAULT_PROJECT.cover ?? "/img/site.jpg"} alt="" width={1200} height={760} />
          <span className="shot-bar">
            <span>
              <b>{l(DEFAULT_PROJECT.name)}</b>
              <small>{TX.available[lang].replace('{n}', String(free.length))}</small>
            </span>
            <span className="round-cta" aria-hidden>
              <IconArrow size={20} />
            </span>
          </span>
        </a>
      </section>

      <section className="block">
        <h2>{TX.how[lang]}</h2>
        <ol className="steps">
          {PRODUCT.steps.map((s, i) => (
            <li key={i}>
              <span className="step-n">{i + 1}</span>
              <h3>{l(s.title)}</h3>
              <p>{l(s.text)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="block">
        <h2>{TX.features[lang]}</h2>
        <div className="feature-grid">
          {PRODUCT.features.map((f, i) => (
            <article key={i} className="feature">
              <span className="feature-icon">{f.icon}</span>
              <h3>{l(f.title)}</h3>
              <p>{l(f.text)}</p>
            </article>
          ))}
        </div>
        <div className="shots">
          <figure>
            <img src="/img/room.jpg" alt="" loading="lazy" width={800} height={520} />
            <figcaption>{l(PRODUCT.features[1].title)}</figcaption>
          </figure>
          <figure>
            <img src="/img/floor.jpg" alt="" loading="lazy" width={800} height={520} />
            <figcaption>{l(PRODUCT.features[0].title)}</figcaption>
          </figure>
        </div>
      </section>

      <section className="block">
        <h2>{TX.projects[lang]}</h2>
        <div className="project-cards">
          {PROJECTS.map((p) => (
            <a key={p.slug} className="project-card" href={`#/p/${p.slug}`}>
              <img src={p.cover ?? "/img/site.jpg"} alt="" loading="lazy" width={600} height={380} />
              <div>
                <h3>{l(p.name)}</h3>
                <p className="muted">{l(p.district)}</p>
                {p.status === 'selling' && p === DEFAULT_PROJECT ? (
                  <p className="ok">
                    {TX.available[lang].replace('{n}', String(free.length))}
                    {minPrice ? ` · ${TX.from[lang].replace('{p}', formatMNT(minPrice))}` : ''}
                  </p>
                ) : p.status === 'selling' ? (
                  <p className="ok">{lang === 'mn' ? 'Борлуулж байна' : 'On sale'}</p>
                ) : (
                  <p className="muted">{TX.coming[lang]}</p>
                )}
                <span className="link-arrow">
                  {TX.seeProject[lang]} <IconArrow size={16} />
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>

      <section className="block harbor-panel" id="for-developers">
        <span className="blob brass" />
        <div>
          <p className="eyebrow">{TX.forDev[lang]}</p>
          <h2>{TX.talk[lang]}</h2>
          <p className="lead">{l(PRODUCT.forDevelopers)}</p>
        </div>
        <div className="glass-card">
          <ContactForm topic="developer" withCompany dark />
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
