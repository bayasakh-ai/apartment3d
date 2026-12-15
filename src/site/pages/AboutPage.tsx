import { PRODUCT } from '../../content/site'
import { useT } from '../../i18n'
import { useStore } from '../../store'
import { SiteFooter } from '../Footer'
import { useL } from '../useL'

const TX = {
  mission: { mn: 'Бидний зорилго', en: 'Our mission' },
  values: { mn: 'Бидний үнэт зүйлс', en: 'What we value' },
  team: { mn: 'Баг', en: 'Team' },
  talk: { mn: 'Хамтран ажиллах уу?', en: 'Want to work together?' },
}

export function AboutPage() {
  const t = useT()
  const l = useL()
  const lang = useStore((s) => s.lang)
  return (
    <div className="page">
      <section className="dark-hero">
        <span className="blob harbor" />
        <span className="blob brass" />
        <p className="eyebrow">{t('navAbout')}</p>
        <h1>
          Bayasakh<span className="brass">3D</span>
        </h1>
        <p className="lead">{l(PRODUCT.about.story)}</p>
      </section>
      <section className="block overlap">
        <div className="feature-grid three">
          {PRODUCT.about.values.map((v, i) => (
            <article key={i} className="feature">
              <span className="step-n">{i + 1}</span>
              <h3>{l(v.title)}</h3>
              <p>{l(v.text)}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="block two-col story">
        <div>
          <p className="eyebrow">{TX.values[lang]}</p>
          <h2>{TX.mission[lang]}</h2>
          <blockquote>{l(PRODUCT.about.mission)}</blockquote>
        </div>
        <figure className="photo">
          <img src="/img/room.jpg" alt="" loading="lazy" width={800} height={520} />
        </figure>
      </section>
      <section className="block">
        <h2>{TX.team[lang]}</h2>
        <div className="team">
          {PRODUCT.about.team.map((m, i) => (
            <div key={i} className="member">
              <span className="avatar">{m.name.slice(0, 1)}</span>
              <b>{m.name}</b>
              <small>{l(m.role)}</small>
            </div>
          ))}
        </div>
      </section>
      <section className="block center cta-strip">
        <h2>{TX.talk[lang]}</h2>
        <a className="btn primary" href="#/contact">
          {t('contactUs')}
        </a>
      </section>
      <SiteFooter />
    </div>
  )
}
