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
      <section className="block narrow">
        <p className="eyebrow">{t('navAbout')}</p>
        <h1>{PRODUCT.name}</h1>
        <p className="lead">{l(PRODUCT.about.story)}</p>
      </section>
      <section className="block narrow quote">
        <h2>{TX.mission[lang]}</h2>
        <blockquote>{l(PRODUCT.about.mission)}</blockquote>
      </section>
      <section className="block narrow">
        <h2>{TX.values[lang]}</h2>
        <div className="feature-grid three">
          {PRODUCT.about.values.map((v, i) => (
            <article key={i} className="feature">
              <h3>{l(v.title)}</h3>
              <p>{l(v.text)}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="block narrow">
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
      <section className="block narrow center">
        <h2>{TX.talk[lang]}</h2>
        <a className="btn primary" href="#/contact">
          {t('contactUs')}
        </a>
      </section>
      <SiteFooter />
    </div>
  )
}
