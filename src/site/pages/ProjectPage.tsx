import { useState } from 'react'
import { SAMPLE_NOTE, type Project } from '../../content/site'
import { BUILDINGS, forSale, MULTI, formatMNT, type Unit } from '../../data/building'
import { useT } from '../../i18n'
import { toursOf } from '../../content/tours'
import { Mortgage } from '../../ui/Mortgage'
import { VIEWER } from '../../route'
import { useStore } from '../../store'
import { ApartmentFinder } from '../ApartmentFinder'
import { ContactForm } from '../ContactForm'
import { ShowroomFooter } from '../Footer'
import { SiteSpin } from '../SiteSpin'
import { useSectionScroll } from '../useSectionScroll'
import { useL } from '../useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const TX = {
  choose: t2('Орон сууц сонгох', 'Choose an apartment'),
  place: t2('Байршил', 'Location'),
  ready: t2('Ашиглалтад орох', 'Ready'),
  buildings: t2('Орон сууцны байр', 'Residential buildings'),
  floors: t2('Давхар', 'Floors'),
  apartments: t2('Нийт айл', 'Apartments'),
  availableNow: t2('Одоо сул', 'Available now'),
  heroCap: t2('Хотхоны ерөнхий харагдац, компьютерийн рендер', 'The complex, computer render'),
  sampleTag: t2('Жишээ үнэ', 'Sample prices'),
  aptsLeadSample: t2('Өрөө, давхар, талбайгаа сонгоод орон сууцаа 3D-ээр нээнэ.', 'Choose rooms, floor and size, then open the apartment in 3D.'),
  live: t2('Шууд мэдээлэл', 'Live'),
  nFree: t2('{n} сул', '{n} free'),
  nFreeAll: t2('Нийт {n} орон сууц сул', '{n} apartments available'),
  seeAll: t2('Бүх орон сууц', 'All apartments'),
  aptsHead: t2('Орон сууцнууд', 'Apartments'),
  aptsLead: t2('Өрөө, давхар, талбайгаа сонгоод орон сууцаа 3D-ээр нээнэ. Үнэ шууд шинэчлэгдэнэ.', 'Choose rooms, floor and size, then open the apartment in 3D. Prices are live.'),
  rooms: t2('{n} өрөө', '{n} rooms'),
  from: t2('{p}-өөс', 'from {p}'),
  soldOut: t2('Дууссан', 'Sold out'),
  reserveNote: t2('Орон сууцаа 3D дээр сонгоод «Онлайн захиалах» товчоор захиалж болно. Энэ нь туршилтын хувилбар, төлбөр авахгүй.', 'Pick an apartment in 3D and press "Reserve online". This is a test version; no payment is taken.'),
  toursHead: t2('Айлын дотор', 'Inside the apartments'),
  toursLead: t2('Өрөө бүрт эргэн тойрноо харж, сумаар нөгөө өрөө рүү шилжинэ.', 'Look around every room and follow the arrows to the next.'),
  tourGo: t2('Аялал эхлүүлэх', 'Start the tour'),
  tourRooms: t2('{n} өрөө', '{n} rooms'),
  planHead: t2('Байр сонгох', 'Choose a building'),
  planLead: t2('Хотхоныг эргүүлж хараад, байр дээр дарж давхар, айлаа 3D-ээр сонгоно.', 'Turn the complex around, then tap a building to pick a floor and apartment in 3D.'),
  why: t2('Хотхоны давуу тал', 'About the complex'),
  buyHead: t2('Хэрхэн худалдан авах вэ', 'How to buy'),
  mgHead: t2('Сард хэд төлөх вэ', 'What you would pay each month'),
  mgLead: t2('Үнэ, урьдчилгаа, хугацаагаа оруулахад сарын төлбөр гарна. Орон сууц бүрийн 3D хуудсанд ч бий.', 'Enter the price, down payment and term to see the monthly payment. Every apartment in 3D has it too.'),
  devHead: t2('Барилгын компани', 'The developer'),
  faq: t2('Түгээмэл асуулт', 'Questions'),
  book: t2('Уулзалт товлох', 'Book a meeting'),
  bookLead: t2('Нэр, утсаа үлдээвэл борлуулалтын ажилтан залгаж цаг товлоно.', 'Leave your name and phone; the sales team will call to set a time.'),
}

export function ProjectPage({ project }: { project: Project }) {
  const t = useT()
  const l = useL()
  useStore((s) => s.lang)
  useStore((s) => s.dataVersion)
  const [rooms, setRooms] = useState<number | null>(null)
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
    return { n, free: av.length, from: av.length ? Math.min(...av.map((u) => u.price)) : 0 }
  })
  const fmt = (s: { mn: string; en: string }, k: string, v: string) => l(s).replace(`{${k}}`, v)
  const pickRooms = (n: number | null) => {
    setRooms(n)
    // the address may already be this one, and then no hashchange scrolls the page
    document.getElementById('apartments')?.scrollIntoView({ block: 'start' })
  }
  const openTour = () => sessionStorage.setItem('apt3d-tour-from', base)

  return (
    <div className="page">
      <section className="hero complex">
        <img className="hour-photo" src={project.cover ?? '/img/renders/hero-complex.jpg'} alt="" />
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
              <span>{l(project.sampleData ? TX.sampleTag : TX.live)}</span>
            </div>
            <ul className="pane-rows">
              {types.map((ty) => (
                <li key={ty.n}>
                  <a href={`${base}/apartments`} onClick={() => pickRooms(ty.n)}>{fmt(TX.rooms, 'n', String(ty.n))}</a>
                  <span>{ty.free ? fmt(TX.from, 'p', formatMNT(ty.from)) : l(TX.soldOut)}</span>
                  <span className={ty.free < 10 ? 'st low' : 'st'}>{fmt(TX.nFree, 'n', String(ty.free))}</span>
                </li>
              ))}
            </ul>
            <p className="pane-foot">
              <span>{fmt(TX.nFreeAll, 'n', String(free.length))}</span>
              <a href={`${base}/apartments`} onClick={() => pickRooms(null)}>{l(TX.seeAll)}</a>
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
            {l(project.delivery) && (
              <div>
                <dt>{l(TX.ready)}</dt>
                <dd className="small">{l(project.delivery)}</dd>
              </div>
            )}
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

      {MULTI && (
        <section className="sec" id="buildings">
          <div className="container">
            <div className="head split-head opens">
              <h2>{l(TX.planHead)}</h2>
              <p className="lead">{l(TX.planLead)}</p>
            </div>
            <SiteSpin />
          </div>
        </section>
      )}

      <section className="sec" id="apartments">
        <div className="container">
          <div className="head split-head opens">
            <h2>{l(TX.aptsHead)}</h2>
            <p className="lead">{project.sampleData ? `${l(TX.aptsLeadSample)} ${l(SAMPLE_NOTE)}` : l(TX.aptsLead)}</p>
          </div>
          <ApartmentFinder rooms={rooms} setRooms={setRooms} />
          <p className="note">{l(TX.reserveNote)}</p>
        </div>
      </section>

      <section className="sec">
        <div className="container form-split" id="mortgage">
          <div>
            <h2>{l(TX.mgHead)}</h2>
            <p className="lead">{l(TX.mgLead)}</p>
          </div>
          <div className="form-well light-card">
            <Mortgage initialPrice={free.length ? Math.min(...free.map((u) => u.price)) : undefined} />
          </div>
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

      {project.highlights.length > 0 && (
        <section className="sec">
          <div className="container">
            <h2 className="opens">{l(TX.why)}</h2>
            <ol className="rows">
              {project.highlights.map((h, i) => (
                <li key={i}>
                  <h3>{l(h.title)}</h3>
                  <p>{l(h.text)}</p>
                </li>
              ))}
            </ol>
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
      </section>

      <section className="sec">
        <div className="container split">
          <div className="split-text">
            <h2>{l(TX.devHead)}</h2>
            {project.logo ? <img className="project-logo" src={project.logo.full} alt={project.developer.name} loading="lazy" /> : <p className="statement">{project.developer.name}</p>}
            {l(project.developer.about) && !project.logo && <p className="lead">{l(project.developer.about)}</p>}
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
            {project.developer.contact.email && (
              <>
                <dt>{t('email')}</dt>
                <dd>
                  <a href={`mailto:${project.developer.contact.email}`}>{project.developer.contact.email}</a>
                </dd>
              </>
            )}
            <dt>{t('address')}</dt>
            <dd>
              {l(project.developer.contact.address)}
              <br />
              <a href={project.developer.contact.mapUrl} target="_blank" rel="noreferrer">
                {t('showMap')}
              </a>
            </dd>
            {l(project.developer.contact.hours) && (
              <>
                <dt>{t('hours')}</dt>
                <dd>{l(project.developer.contact.hours)}</dd>
              </>
            )}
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
