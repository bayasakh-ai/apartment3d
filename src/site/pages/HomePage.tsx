import { DEFAULT_PROJECT, PRODUCT } from '../../content/site'
import { BUILDINGS, forSale } from '../../data/building'
import { useT } from '../../i18n'
import { VIEWER } from '../../route'
import { useStore } from '../../store'
import { ContactForm } from '../ContactForm'
import { SiteFooter } from '../Footer'
import { useSectionScroll } from '../useSectionScroll'
import { useL } from '../useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const PROJECT = `#/p/${DEFAULT_PROJECT.slug}`
const HERO = '/img/renders/hero-dusk.jpg'

const TX = {
  h1: t2('Барихаасаа өмнө байраа харуулаарай', 'Show the home before you build it'),
  lead: t2('Зураг төслийг тань утсаар үзэх 3D танхим, 360° аялал болгоно.', 'Your plan sheets become a 3D showroom and 360° tours buyers open on a phone.'),
  demo: t2('Демо төсөл үзэх', 'Open the demo project'),
  talk: t2('Танилцуулга авах', 'Book a demo'),
  heroCap: t2('A төрлийн айл үдшийн гэрэлд. 1-р байрны зураг төслөөс Blender-т рендерлэв.', 'Type A apartment at dusk, rendered in Blender from building 1’s plan sheets.'),
  demoLabel: t2('Демо төсөл', 'Demo project'),
  paneBuildings: t2('Орон сууцны байр', 'Residential buildings'),
  paneApts: t2('Айл', 'Apartments'),
  paneTypes: t2('Бодит рендертэй төрөл', 'Types rendered'),
  paneFree: t2('{n} айл одоо сул', '{n} apartments available now'),
  oneLink: t2('Нэг холбоосонд бүх хотхон', 'The whole complex in one link'),
  oneLinkLead: t2('Худалдан авагч хотхоноос байр, давхар, айл, өрөө рүү шууд орно.', 'Buyers go from the complex to a building, a floor, an apartment and a room.'),
  capSite: t2('Хотхон эргэн тойрныхоо хамт, компьютерийн рендер', 'The complex in its surroundings, computer render'),
  capFloor: t2('Давхар: айл бүр төлөв, талбайтайгаа', 'A floor: every apartment with its status and area'),
  capRoom: t2('Айл: өрөө бүр нэр, талбайтайгаа', 'An apartment: every room with its name and area'),
  inside: t2('Танхимд юу байдаг вэ', 'What the showroom holds'),
  rows: [
    { t: t2('Хотхон 3D-ээр', 'The complex in 3D'), d: t2('Бүх байр, давхар, айл нэг дор. Үнэ, төлөв нь админаас шууд шинэчлэгдэнэ.', 'Every building, floor and apartment, with prices and statuses updated live from the admin page.'), href: VIEWER, go: t2('3D нээх', 'Open 3D') },
    { t: t2('Бодит нарны гэрэл', 'Real sunlight'), d: t2('Улаанбаатарын нарны байрлалаар өвөл, зунд өрөөнд гэрэл хэрхэн тусахыг харуулна.', 'Winter and summer sun entering each room, from the real sun position over Ulaanbaatar.'), href: VIEWER, go: t2('Нарыг үзэх', 'See the sun') },
    { t: t2('360° аялал', '360° tours'), d: t2('Загвар байргүй айлыг ч тавилгатай нь рендерлэж, өрөө өрөөгөөр үзүүлнэ.', 'Apartments with no model home are rendered furnished and shown room by room.'), href: `${PROJECT}/tour/render-a`, go: t2('Аялал эхлүүлэх', 'Start a tour') },
    { t: t2('Тооцоолуур ба захиалга', 'Payments and reservations'), d: t2('Сарын төлбөрөө тооцож, үзлэгт бүртгүүлж, айлаа онлайнаар захиална.', 'Buyers work out the monthly payment, book a viewing and reserve online.'), href: `${PROJECT}/mortgage`, go: t2('Тооцоолох', 'Try it') },
  ],
  figs: [
    { n: '17', l: t2('зургийн хуудаснаас 3D болгосон', 'plan sheets turned into 3D') },
    { n: '475', l: t2('айл демо хотхонд', 'apartments in the demo complex') },
    { n: '6', l: t2('айлын төрөл бодит рендертэй', 'apartment types rendered') },
  ],
  noModel: t2('Загвар байргүй ч бодитоор', 'Real, without a model home'),
  noModelLead: t2('Айлын төрөл бүрийг таны зураг төслийн хэмжээгээр тавилга, гал тогоотой нь рендерлэнэ.', 'Each apartment type is rendered at your plan’s real size, furnished, kitchen and all.'),
  noModelFacts: [
    t2('Төрөл бүрт 4–7 өрөөний 360° зураг', '4 to 7 rooms in 360° per type'),
    t2('Өрөө хооронд сумаар шилжинэ', 'Arrows walk from room to room'),
    t2('Хана, шал, тавилгыг таны сонгосноор', 'Walls, floors and furniture to your choice'),
  ],
  tourGo: t2('A төрлийн аялал үзэх', 'Tour type A'),
  noModelCap: t2('A төрлийн айлын гал тогоо', 'Type A kitchen'),
  how: t2('Хэрхэн эхлэх вэ', 'How to start'),
  steps: [
    { t: t2('Зургаа илгээнэ', 'Send the plans'), d: t2('Давхрын зураг, фасадын зургаа PDF эсвэл зургаар илгээнэ.', 'Send floor plans and facades as PDFs or images.') },
    { t: t2('Бид танхимыг бэлтгэнэ', 'We build the showroom'), d: t2('Хотхоны 3D, айлын төрлүүдийн 360° аялал, үнэ, төлвийг тохируулна.', 'The 3D complex, 360° tours of each type, prices and statuses.') },
    { t: t2('Холбоосоо хуваалцана', 'Share the link'), d: t2('Брошюрт QR код хэвлэж, хүсэлтүүдийг Telegram болон админаас авна.', 'Print QR codes on brochures; requests arrive on Telegram and in the admin page.') },
  ],
  start: t2('Төслөө эхлүүлэх', 'Start your project'),
}

export function HomePage() {
  const l = useL()
  const t = useT()
  useStore((s) => s.lang)
  useStore((s) => s.dataVersion)
  const units = BUILDINGS.flatMap((b) => b.units).filter(forSale)
  const free = units.filter((u) => u.status === 'available').length
  const residential = BUILDINGS.filter((b) => !b.spec.use || b.spec.use === 'residential').length
  useSectionScroll({ '#/how': 'how' })
  const c = PRODUCT.contact

  return (
    <div className="page">
      <section className="hero">
        <img className="hour-photo" src={HERO} alt="" />
        <span className="hour-scrim" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-text">
            <h1>{l(TX.h1)}</h1>
            <p className="lead">{l(TX.lead)}</p>
            <div className="actions">
              <a className="btn primary" href={PROJECT}>
                {l(TX.demo)}
              </a>
              <a className="btn" href="#/contact">
                {l(TX.talk)}
              </a>
            </div>
          </div>
          <div className="glass-pane pane">
            <div className="pane-head">
              <b>{l(DEFAULT_PROJECT.name)}</b>
              <span>{l(TX.demoLabel)}</span>
            </div>
            <a className="pane-shot" href={VIEWER} aria-label={t('open3d')}>
              <img src="/img/shot-site.jpg" alt={l(TX.capSite)} width={1600} height={900} />
            </a>
            <ul className="pane-rows">
              {[
                [l(TX.paneBuildings), String(residential)],
                [l(TX.paneApts), String(units.length)],
                [l(TX.paneTypes), '6'],
              ].map(([k, v]) => (
                <li key={k}>
                  <b>{k}</b>
                  <span />
                  <span className="st">{v}</span>
                </li>
              ))}
            </ul>
            <p className="pane-foot">
              <span>{l(TX.paneFree).replace('{n}', String(free))}</span>
              <a href={VIEWER}>{t('open3d')}</a>
            </p>
          </div>
        </div>
        <p className="hero-cap">{l(TX.heroCap)}</p>
      </section>

      <section className="sec">
        <div className="container">
          <div className="head split-head opens">
            <h2>{l(TX.oneLink)}</h2>
            <p className="lead">{l(TX.oneLinkLead)}</p>
          </div>
          <a className="photo wide" href={VIEWER}>
            <img src="/img/shot-site.jpg" alt={l(TX.capSite)} loading="lazy" width={1600} height={900} />
            <span className="caption">{l(TX.capSite)}</span>
          </a>
          <div className="pair">
            <figure className="photo">
              <img src="/img/shot-floor.jpg" alt={l(TX.capFloor)} loading="lazy" width={1200} height={900} />
              <figcaption>{l(TX.capFloor)}</figcaption>
            </figure>
            <figure className="photo">
              <img src="/img/shot-unit.jpg" alt={l(TX.capRoom)} loading="lazy" width={1200} height={900} />
              <figcaption>{l(TX.capRoom)}</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="container">
          <h2 className="opens">{l(TX.inside)}</h2>
          <ol className="rows">
            {TX.rows.map((r) => (
              <li key={r.t.en}>
                <h3>{l(r.t)}</h3>
                <p>{l(r.d)}</p>
                <a className="row-go" href={r.href}>
                  {l(r.go)}
                </a>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="band ink">
        <div className="container figures">
          {TX.figs.map((f) => (
            <div key={f.n}>
              <b>{f.n}</b>
              <span>{l(f.l)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="sec">
        <div className="container split">
          <div className="split-text">
            <h2>{l(TX.noModel)}</h2>
            <p className="lead">{l(TX.noModelLead)}</p>
            <ul className="fact-list">
              {TX.noModelFacts.map((f) => (
                <li key={f.en}>{l(f)}</li>
              ))}
            </ul>
            <a className="btn primary" href={`${PROJECT}/tour/render-a`}>
              {l(TX.tourGo)}
            </a>
          </div>
          <figure className="photo tall">
            <img src="/img/renders/a-kitchen-photo.jpg" alt={l(TX.noModelCap)} loading="lazy" width={1600} height={1067} />
            <figcaption>{l(TX.noModelCap)}</figcaption>
          </figure>
        </div>
      </section>

      <section className="sec well" id="how">
        <div className="container">
          <h2 className="opens">{l(TX.how)}</h2>
          <ol className="steps">
            {TX.steps.map((s) => (
              <li key={s.t.en}>
                <h3>{l(s.t)}</h3>
                <p>{l(s.d)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="sec" id="start">
        <div className="container form-split">
          <div>
            <h2>{l(TX.start)}</h2>
            <p className="lead">{l(PRODUCT.forDevelopers)}</p>
            {(c.phone || c.email) && (
              <dl className="spec">
                {c.phone && (
                  <>
                    <dt>{t('callUs')}</dt>
                    <dd>
                      <a href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a>
                    </dd>
                  </>
                )}
                {c.email && (
                  <>
                    <dt>{t('email')}</dt>
                    <dd>
                      <a href={`mailto:${c.email}`}>{c.email}</a>
                    </dd>
                  </>
                )}
              </dl>
            )}
          </div>
          <div className="form-well">
            <ContactForm topic="developer" withCompany />
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
