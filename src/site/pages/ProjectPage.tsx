import type { Project } from '../../content/site'
import { BUILDINGS, forSale, COMPLEX, MULTI, SITE, formatMNT, type Unit } from '../../data/building'
import { useT } from '../../i18n'
import GROUND from '../../data/real/site_ground.json'
import { toursOf } from '../../content/tours'
import { Mortgage } from '../../ui/Mortgage'
import { VIEWER } from '../../route'
import { useStore } from '../../store'
import { ContactForm } from '../ContactForm'
import { SiteFooter } from '../Footer'
import { IconArrow } from '../icons'
import { ContactCard } from './ContactPage'
import { useL } from '../useL'

const TX = {
  delivery: { mn: 'Ашиглалтад орох', en: 'Ready' },
  buildings: { mn: 'Байр', en: 'Buildings' },
  floors: { mn: 'Давхар', en: 'Floors' },
  apartments: { mn: 'Нийт айл', en: 'Apartments' },
  availableNow: { mn: 'Одоо сул', en: 'Available now' },
  types: { mn: 'Айлын төрлүүд', en: 'Apartment types' },
  rooms: { mn: '{n} өрөө', en: '{n}-room' },
  area: { mn: '{a}–{b} м²', en: '{a}–{b} m²' },
  from: { mn: '{p}-өөс', en: 'from {p}' },
  left: { mn: '{n} сул', en: '{n} available' },
  soldOut: { mn: 'Дууссан', en: 'Sold out' },
  plan: { mn: 'Хотхоны байршил', en: 'Site plan' },
  planHint: { mn: 'Байр дээр дарж 3D-ээр үзээрэй', en: 'Tap a building to explore it in 3D' },
  developer: { mn: 'Барилгын компани', en: 'The developer' },
  since: { mn: '{y} оноос', en: 'since {y}' },
  delivered: { mn: 'ашиглалтад оруулсан төсөл', en: 'projects delivered' },
  built: { mn: 'айл барьсан', en: 'apartments built' },
  buying: { mn: 'Худалдан авах нөхцөл', en: 'How to buy' },
  mgTitle: { mn: 'Сард хэд төлөх вэ?', en: 'What would you pay each month?' },
  mgLead: { mn: 'Байрны үнэ, урьдчилгаа, хугацаагаа оруулаад сарын төлбөрөө тооцоорой. Айл бүрийн 3D хуудсанд ч мөн адил тооцоолуур бий.', en: 'Enter the price, down payment and term to see your monthly payment. Every apartment in 3D has the same calculator.' },
  faq: { mn: 'Түгээмэл асуулт', en: 'FAQ' },
  ask: { mn: 'Асуулт асуух', en: 'Ask a question' },
  book: { mn: 'Үзлэгт бүртгүүлэх', en: 'Book a viewing' },
}

function SitePlan() {
  const pad = 4
  const w = SITE.x1 - SITE.x0 + pad * 2
  const h = SITE.y1 - SITE.y0 + pad * 2
  const fs = Math.max(w, h) / 16
  return (
    <svg className="site-plan" viewBox={`${SITE.x0 - pad} ${SITE.y0 - pad} ${w} ${h}`}>
      <image href="/img/site-ground.jpg" x={GROUND.x0} y={GROUND.y0} width={GROUND.x1 - GROUND.x0} height={GROUND.y1 - GROUND.y0} preserveAspectRatio="none" opacity={0.9} />
      {COMPLEX.buildings.map((cb) => {
        const b = BUILDINGS.find((x) => x.id === cb.id)!
        const rects = [...b.plan.rooms.flatMap((r) => r.rects), ...b.plan.walls, ...b.plan.solids]
        const cx = (b.bounds.x0 + b.bounds.x1) / 2 + cb.x
        const cy = (b.bounds.y0 + b.bounds.y1) / 2 + cb.y
        const free = b.units.filter((u) => u.status === 'available').length
        const low = !!b.spec.use && b.spec.use !== 'residential'
        return (
          <a key={cb.id} href={MULTI ? `${VIEWER}/b/${cb.id}` : VIEWER} className="sp-building">
            {rects.map((r, i) => (
              <rect key={i} x={r.x0 + cb.x} y={r.y0 + cb.y} width={r.x1 - r.x0} height={r.y1 - r.y0} />
            ))}
            <text x={cx} y={cy + fs * (low ? 0.3 : 0.1)} fontSize={low ? fs * 0.55 : fs} textAnchor="middle" fontWeight={800}>
              {low ? (b.spec.use === 'service' ? '🛍' : '🧸') : cb.label}
            </text>
            {!low && (
              <text x={cx} y={cy + fs * 0.95} fontSize={fs * 0.55} textAnchor="middle" className="sp-free">
                {free}
              </text>
            )}
          </a>
        )
      })}
    </svg>
  )
}

export function ProjectPage({ project }: { project: Project }) {
  const t = useT()
  const l = useL()
  const lang = useStore((s) => s.lang)
  useStore((s) => s.dataVersion)
  const units: Unit[] = BUILDINGS.flatMap((b) => b.units).filter(forSale)
  const free = units.filter((u) => u.status === 'available')
  const floors = BUILDINGS.filter((b) => !b.spec.use || b.spec.use === 'residential').map((b) => b.spec.floors)
  const minF = Math.min(...floors)
  const maxF = Math.max(...floors)

  // apartment types by number of rooms
  const counts = [...new Set(units.map((u) => u.roomCount))].sort((a, b) => a - b)
  const types = counts.map((n) => {
    const all = units.filter((u) => u.roomCount === n)
    const av = all.filter((u) => u.status === 'available')
    const areas = all.map((u) => u.area)
    return { n, min: Math.min(...areas), max: Math.max(...areas), free: av.length, from: av.length ? Math.min(...av.map((u) => u.price)) : 0 }
  })

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="page">
      <section className="hero-card project">
        <span className="blob harbor" />
        <span className="blob brass" />
        <div className="hero-text">
          <p className="eyebrow">{l(project.district)}</p>
          <h1>{l(project.name)}</h1>
          <p className="lead">{l(project.tagline)}</p>
          <div className="hero-cta">
            <a className="btn primary" href={VIEWER}>
              {t('open3d')} <IconArrow size={18} />
            </a>
            <button className="btn glass" onClick={() => scrollTo('contact')}>
              {TX.book[lang]}
            </button>
          </div>
        </div>
        <a className="hero-shot" href={VIEWER} aria-label={t('open3d')}>
          <img src={project.cover ?? "/img/site.jpg"} alt="" width={1200} height={760} />
          <span className="shot-bar">
            <span>
              <b>{t('nav3dTour')}</b>
              <small>{TX.availableNow[lang]}: {free.length}</small>
            </span>
            <span className="round-cta" aria-hidden>
              <IconArrow size={20} />
            </span>
          </span>
        </a>
      </section>

      <section className="block stats overlap-sm">
        <div>
          <b>{l(project.delivery)}</b>
          <span>{TX.delivery[lang]}</span>
        </div>
        <div>
          <b>{BUILDINGS.filter((b) => !b.spec.use || b.spec.use === 'residential').length}</b>
          <span>{TX.buildings[lang]}</span>
        </div>
        <div>
          <b>{minF === maxF ? minF : `${minF}–${maxF}`}</b>
          <span>{TX.floors[lang]}</span>
        </div>
        <div>
          <b>{units.length}</b>
          <span>{TX.apartments[lang]}</span>
        </div>
        <div className="hl">
          <b>{free.length}</b>
          <span>{TX.availableNow[lang]}</span>
        </div>
      </section>

      <section className="block">
        <div className="feature-grid four">
          {project.highlights.map((h, i) => (
            <article key={i} className="feature">
              <span className="feature-icon">{h.icon}</span>
              <h3>{l(h.title)}</h3>
              <p>{l(h.text)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="block">
        <h2>{TX.types[lang]}</h2>
        <div className="types">
          {types.map((ty) => (
            <a
              key={ty.n}
              className="type-card"
              href={VIEWER}
              onClick={() => useStore.setState({ roomsFilter: ty.n })}
            >
              <h3>{TX.rooms[lang].replace('{n}', String(ty.n))}</h3>
              <p className="muted">{TX.area[lang].replace('{a}', String(ty.min)).replace('{b}', String(ty.max))}</p>
              <p className="price">{ty.free ? TX.from[lang].replace('{p}', formatMNT(ty.from)) : TX.soldOut[lang]}</p>
              <p className={ty.free ? 'ok' : 'muted'}>{TX.left[lang].replace('{n}', String(ty.free))}</p>
              <span className="link-arrow">
                {t('open3d')} <IconArrow size={16} />
              </span>
            </a>
          ))}
        </div>
      </section>

      {MULTI && (
        <section className="block two-col">
          <div>
            <h2>{TX.plan[lang]}</h2>
            <p className="muted">{TX.planHint[lang]}</p>
            <div className="legend-row">
              <i className="lg-free" /> {TX.availableNow[lang]}
            </div>
          </div>
          <SitePlan />
        </section>
      )}

      <section className="block two-col">
        <div>
          <p className="eyebrow">{TX.developer[lang]}</p>
          <h2>{project.developer.name}</h2>
          <p className="lead">{l(project.developer.about)}</p>
          <div className="dev-stats">
            <div>
              <b>{TX.since[lang].replace('{y}', String(project.developer.founded))}</b>
            </div>
            <div>
              <b>{project.developer.delivered}</b> <span>{TX.delivered[lang]}</span>
            </div>
            <div>
              <b>{project.developer.apartmentsBuilt.toLocaleString('en-US')}</b> <span>{TX.built[lang]}</span>
            </div>
          </div>
        </div>
        <ContactCard title={project.developer.name} c={project.developer.contact} />
      </section>

      <section className="block">
        <h2>{TX.buying[lang]}</h2>
        <div className="feature-grid four">
          {project.buying.map((b, i) => (
            <article key={i} className="feature">
              <h3>{l(b.title)}</h3>
              <p>{l(b.text)}</p>
            </article>
          ))}
        </div>
      </section>

      {toursOf(project.slug).length > 0 && (
        <section className="block" id="tour">
          <p className="eyebrow">360°</p>
          <h2>{t('tourSection')}</h2>
          <p className="lead">{t('tourLead')}</p>
          <div className="tour-cards">
            {toursOf(project.slug).map((tr) => (
              <a key={tr.id} className="tour-card" href={`#/p/${project.slug}/tour/${tr.id}`} onClick={() => sessionStorage.setItem('apt3d-tour-from', `#/p/${project.slug}`)}>
                <img src={tr.scenes.find((x) => x.id === 'living')?.image ?? tr.scenes[0].image} alt="" loading="lazy" />
                <span className="tour-badge-sm">360°</span>
                <span className="shot-bar">
                  <span>
                    <b>{tr.name[lang]}</b>
                    <small>{t('tourRooms', { n: tr.scenes.length })}</small>
                  </span>
                  <span className="round-cta" aria-hidden>
                    <IconArrow size={20} />
                  </span>
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="block two-col mg-section" id="mortgage">
        <div>
          <p className="eyebrow">{t('mortgage')}</p>
          <h2>{TX.mgTitle[lang]}</h2>
          <p className="lead">{TX.mgLead[lang]}</p>
        </div>
        <div className="mg-card">
          <Mortgage initialPrice={free.length ? Math.min(...free.map((u) => u.price)) : undefined} />
        </div>
      </section>

      <section className="block narrow">
        <h2>{TX.faq[lang]}</h2>
        <div className="faq">
          {project.faq.map((f, i) => (
            <details key={i}>
              <summary>{l(f.q)}</summary>
              <p>{l(f.a)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="block harbor-panel" id="contact">
        <span className="blob brass" />
        <div>
          <p className="eyebrow">{l(project.name)}</p>
          <h2>{TX.ask[lang]}</h2>
        </div>
        <div className="glass-card">
          <ContactForm topic="project" dark />
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
