import type { Project } from '../../content/site'
import { BUILDINGS, forSale, COMPLEX, MULTI, SITE, formatMNT, type Unit } from '../../data/building'
import { useT } from '../../i18n'
import GROUND from '../../data/real/site_ground.json'
import { toursOf } from '../../content/tours'
import { Mortgage } from '../../ui/Mortgage'
import { VIEWER } from '../../route'
import { useStore } from '../../store'
import { ContactForm } from '../ContactForm'
import { ShowroomFooter } from '../Footer'
import { useSectionScroll } from '../useSectionScroll'
import { useL } from '../useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const TX = {
  choose: t2('Айл сонгох', 'Choose an apartment'),
  place: t2('Байршил', 'Location'),
  ready: t2('Ашиглалтад орох', 'Ready'),
  buildings: t2('Орон сууцны байр', 'Residential buildings'),
  floors: t2('Давхар', 'Floors'),
  apartments: t2('Нийт айл', 'Apartments'),
  availableNow: t2('Одоо сул', 'Available now'),
  heroCap: t2('A төрлийн айл үдшийн гэрэлд, компьютерийн рендер', 'Type A apartment at dusk, computer render'),
  live: t2('Шууд мэдээлэл', 'Live'),
  nFree: t2('{n} сул', '{n} free'),
  nFreeAll: t2('Нийт {n} айл сул', '{n} apartments available'),
  seeAll: t2('Бүх айл', 'All apartments'),
  aptsHead: t2('Айлууд', 'Apartments'),
  aptsLead: t2('Үнэ, сул айлын тоо борлуулалтын албанаас шууд шинэчлэгдэнэ.', 'Prices and availability come live from the sales office.'),
  type: t2('Төрөл', 'Type'),
  area: t2('Талбай', 'Area'),
  price: t2('Үнэ', 'Price'),
  free: t2('Сул', 'Available'),
  rooms: t2('{n} өрөө', '{n} rooms'),
  from: t2('{p}-өөс', 'from {p}'),
  soldOut: t2('Дууссан', 'Sold out'),
  pick3d: t2('3D-ээр сонгох', 'Choose in 3D'),
  reserveNote: t2('Айлаа 3D дээр сонгоод «Онлайн захиалах» товчоор захиалж болно. Энэ нь туршилтын хувилбар, төлбөр авахгүй.', 'Pick an apartment in 3D and press "Reserve online". This is a test version; no payment is taken.'),
  toursHead: t2('Айлын дотор', 'Inside the apartments'),
  toursLead: t2('Өрөө бүрт эргэн тойрноо харж, сумаар нөгөө өрөө рүү шилжинэ.', 'Look around every room and follow the arrows to the next.'),
  tourGo: t2('Аялал эхлүүлэх', 'Start the tour'),
  tourRooms: t2('{n} өрөө', '{n} rooms'),
  planHead: t2('Хотхоны байршил', 'Site plan'),
  planLead: t2('Байр дээр дарж 3D-ээр үзнэ. Тоо нь тухайн байрны сул айл.', 'Tap a building to open it in 3D. The number is its available apartments.'),
  service: t2('Үйлчилгээ', 'Shops'),
  daycare: t2('Цэцэрлэг', 'Daycare'),
  buyHead: t2('Хэрхэн худалдан авах вэ', 'How to buy'),
  mgHead: t2('Сард хэд төлөх вэ', 'What you would pay each month'),
  mgLead: t2('Үнэ, урьдчилгаа, хугацаагаа оруулахад сарын төлбөр гарна. Айл бүрийн 3D хуудсанд ч бий.', 'Enter the price, down payment and term to see the monthly payment. Every apartment in 3D has it too.'),
  devHead: t2('Барилгын компани', 'The developer'),
  faq: t2('Түгээмэл асуулт', 'Questions'),
  book: t2('Үзлэгт бүртгүүлэх', 'Book a viewing'),
  bookLead: t2('Нэр, утсаа үлдээвэл борлуулалтын ажилтан залгаж цаг товлоно.', 'Leave your name and phone; the sales team will call to set a time.'),
}

function SitePlan() {
  const l = useL()
  const pad = 4
  const w = SITE.x1 - SITE.x0 + pad * 2
  const h = SITE.y1 - SITE.y0 + pad * 2
  const fs = Math.max(w, h) / 16
  return (
    <svg className="site-plan" viewBox={`${SITE.x0 - pad} ${SITE.y0 - pad} ${w} ${h}`} role="img" aria-label={l(TX.planHead)}>
      <image href="/img/site-ground.jpg" x={GROUND.x0} y={GROUND.y0} width={GROUND.x1 - GROUND.x0} height={GROUND.y1 - GROUND.y0} preserveAspectRatio="none" opacity={0.85} />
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
            <text x={cx} y={cy + fs * (low ? 0.2 : 0.1)} fontSize={low ? fs * 0.45 : fs} textAnchor="middle">
              {low ? l(b.spec.use === 'service' ? TX.service : TX.daycare) : cb.label}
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
  useStore((s) => s.lang)
  useStore((s) => s.dataVersion)
  const base = `#/p/${project.slug}`
  useSectionScroll({ [`${base}/apartments`]: 'apartments', [`${base}/tours`]: 'tours', [`${base}/mortgage`]: 'mortgage', [`${base}/contact`]: 'contact' })

  const units: Unit[] = BUILDINGS.flatMap((b) => b.units).filter(forSale)
  const free = units.filter((u) => u.status === 'available')
  const residential = BUILDINGS.filter((b) => !b.spec.use || b.spec.use === 'residential')
  const floors = residential.map((b) => b.spec.floors)
  const minF = Math.min(...floors)
  const maxF = Math.max(...floors)
  const tours = toursOf(project.slug)
  const lead = tours.find((x) => x.id.startsWith('render-')) ?? tours[0]
  const others = tours.filter((x) => x !== lead)

  const counts = [...new Set(units.map((u) => u.roomCount))].sort((a, b) => a - b)
  const types = counts.map((n) => {
    const all = units.filter((u) => u.roomCount === n)
    const av = all.filter((u) => u.status === 'available')
    const areas = all.map((u) => u.area)
    return { n, min: Math.min(...areas), max: Math.max(...areas), free: av.length, from: av.length ? Math.min(...av.map((u) => u.price)) : 0 }
  })
  const fmt = (s: { mn: string; en: string }, k: string, v: string) => l(s).replace(`{${k}}`, v)
  const openTour = () => sessionStorage.setItem('apt3d-tour-from', base)

  return (
    <div className="page">
      <section className="hero">
        <img className="hour-photo" src={project.cover ?? '/img/renders/hero-dusk.jpg'} alt="" />
        <span className="hour-scrim" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-text">
            <h1>{l(project.name)}</h1>
            <p className="lead">{l(project.tagline)}</p>
            <div className="actions">
              <a className="btn primary" href={`${base}/apartments`}>
                {l(TX.choose)}
              </a>
              <a className="btn" href={VIEWER}>
                {t('open3d')}
              </a>
            </div>
          </div>
          <div className="glass-pane pane">
            <div className="pane-head">
              <b>{l(TX.aptsHead)}</b>
              <span>{l(TX.live)}</span>
            </div>
            <ul className="pane-rows">
              {types.map((ty) => (
                <li key={ty.n}>
                  <b>{fmt(TX.rooms, 'n', String(ty.n))}</b>
                  <span>{ty.free ? fmt(TX.from, 'p', formatMNT(ty.from)) : l(TX.soldOut)}</span>
                  <span className={ty.free < 10 ? 'st low' : 'st'}>{fmt(TX.nFree, 'n', String(ty.free))}</span>
                </li>
              ))}
            </ul>
            <p className="pane-foot">
              <span>{fmt(TX.nFreeAll, 'n', String(free.length))}</span>
              <a href={`${base}/apartments`}>{l(TX.seeAll)}</a>
            </p>
          </div>
        </div>
        {!project.cover && <p className="hero-cap">{l(TX.heroCap)}</p>}
      </section>

      <section className="sec tight">
        <div className="container">
          <dl className="figure-row">
            <div>
              <dt>{l(TX.place)}</dt>
              <dd className="small">{l(project.district)}</dd>
            </div>
            <div>
              <dt>{l(TX.ready)}</dt>
              <dd className="small">{l(project.delivery)}</dd>
            </div>
            <div>
              <dt>{l(TX.buildings)}</dt>
              <dd>{residential.length}</dd>
            </div>
            <div>
              <dt>{l(TX.floors)}</dt>
              <dd>{minF === maxF ? minF : `${minF}–${maxF}`}</dd>
            </div>
            <div>
              <dt>{l(TX.apartments)}</dt>
              <dd>{units.length}</dd>
            </div>
            <div>
              <dt>{l(TX.availableNow)}</dt>
              <dd>{free.length}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="sec" id="apartments">
        <div className="container">
          <div className="head split-head opens">
            <h2>{l(TX.aptsHead)}</h2>
            <p className="lead">{l(TX.aptsLead)}</p>
          </div>
          <div className="table-wrap">
            <table className="apt-table">
              <thead>
                <tr>
                  <th scope="col">{l(TX.type)}</th>
                  <th scope="col">{l(TX.area)}</th>
                  <th scope="col">{l(TX.price)}</th>
                  <th scope="col">{l(TX.free)}</th>
                  <th scope="col">
                    <span className="visually-hidden">{l(TX.pick3d)}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {types.map((ty) => (
                  <tr key={ty.n}>
                    <th scope="row">{fmt(TX.rooms, 'n', String(ty.n))}</th>
                    <td className="num" data-label={l(TX.area)}>{ty.min === ty.max ? ty.min : `${ty.min}–${ty.max}`} м²</td>
                    <td className="num" data-label={l(TX.price)}>{ty.free ? fmt(TX.from, 'p', formatMNT(ty.from)) : l(TX.soldOut)}</td>
                    <td className="num" data-label={l(TX.free)}>{ty.free}</td>
                    <td className="go">
                      <a href={VIEWER} onClick={() => useStore.setState({ roomsFilter: ty.n })}>
                        {l(TX.pick3d)}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">{l(TX.reserveNote)}</p>
        </div>
      </section>

      {lead && (
        <section className="sec" id="tours">
          <div className="container">
            <div className="head split-head opens">
              <h2>{l(TX.toursHead)}</h2>
              <p className="lead">{l(TX.toursLead)}</p>
            </div>
            <div className={others.length ? 'tour-grid' : 'tour-grid single'}>
              <a className="tour-card lead-card" href={`${base}/tour/${lead.id}`} onClick={openTour}>
                <span className="photo">
                  <img src={lead.cover ?? lead.scenes[0].image} alt="" loading="lazy" width={1400} height={1000} />
                </span>
                <span className="tour-meta">
                  <b>{l(lead.name)}</b>
                  <span>{fmt(TX.tourRooms, 'n', String(lead.scenes.length))}</span>
                  <span className="row-go">{l(TX.tourGo)}</span>
                </span>
              </a>
              {others.map((tr) => (
                <a key={tr.id} className="tour-card" href={`${base}/tour/${tr.id}`} onClick={openTour}>
                  <span className="photo">
                    <img src={tr.cover ?? tr.scenes[0].image} alt="" loading="lazy" width={1400} height={1000} />
                  </span>
                  <span className="tour-meta">
                    <b>{l(tr.name)}</b>
                    <span>{fmt(TX.tourRooms, 'n', String(tr.scenes.length))}</span>
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {MULTI && (
        <section className="sec well">
          <div className="container split">
            <div className="split-text">
              <h2>{l(TX.planHead)}</h2>
              <p className="lead">{l(TX.planLead)}</p>
            </div>
            <SitePlan />
          </div>
        </section>
      )}

      <section className="sec">
        <div className="container">
          <h2 className="opens">{l(TX.buyHead)}</h2>
          <ol className="rows">
            {project.buying.map((b, i) => (
              <li key={i}>
                <h3>{l(b.title)}</h3>
                <p>{l(b.text)}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="container form-split mg-split" id="mortgage">
          <div>
            <h2>{l(TX.mgHead)}</h2>
            <p className="lead">{l(TX.mgLead)}</p>
          </div>
          <div className="form-well">
            <Mortgage initialPrice={free.length ? Math.min(...free.map((u) => u.price)) : undefined} />
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="container split">
          <div className="split-text">
            <h2>{l(TX.devHead)}</h2>
            <p className="statement">{project.developer.name}</p>
            <p className="lead">{l(project.developer.about)}</p>
          </div>
          <dl className="spec">
            <dt>{t('callUs')}</dt>
            <dd>
              <a href={`tel:${project.developer.contact.phone.replace(/\s/g, '')}`}>{project.developer.contact.phone}</a>
              {project.developer.contact.phone2 && (
                <>
                  <br />
                  <a href={`tel:${project.developer.contact.phone2.replace(/\s/g, '')}`}>{project.developer.contact.phone2}</a>
                </>
              )}
            </dd>
            <dt>{t('email')}</dt>
            <dd>
              <a href={`mailto:${project.developer.contact.email}`}>{project.developer.contact.email}</a>
            </dd>
            <dt>{t('address')}</dt>
            <dd>
              {l(project.developer.contact.address)}
              <br />
              <a href={project.developer.contact.mapUrl} target="_blank" rel="noreferrer">
                {t('showMap')}
              </a>
            </dd>
            <dt>{t('hours')}</dt>
            <dd>{l(project.developer.contact.hours)}</dd>
          </dl>
        </div>
      </section>

      <section className="sec">
        <div className="container faq-split">
          <h2 className="opens">{l(TX.faq)}</h2>
          <div className="faq">
            {project.faq.map((f, i) => (
              <details key={i}>
                <summary>{l(f.q)}</summary>
                <p>{l(f.a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="band ink" id="contact">
        <div className="container form-split">
          <div>
            <h2>{l(TX.book)}</h2>
            <p className="lead">{l(TX.bookLead)}</p>
          </div>
          <ContactForm topic="project" dark />
        </div>
      </section>

      <ShowroomFooter />
    </div>
  )
}
