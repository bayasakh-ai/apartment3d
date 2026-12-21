import { PRODUCT } from '../../content/site'
import { useStore } from '../../store'
import { SiteFooter } from '../Footer'
import { useL } from '../useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const TX = {
  title: t2('Бидний тухай', 'About us'),
  values: t2('Бидний баримталдаг зүйл', 'What we hold to'),
  team: t2('Баг', 'Team'),
  talk: t2('Хамтран ажиллах уу?', 'Want to work together?'),
  talkGo: t2('Холбогдох', 'Get in touch'),
}

export function AboutPage() {
  const l = useL()
  useStore((s) => s.lang)
  const team = PRODUCT.about.team.filter((m) => m.name && m.name !== "—")
  const showTeam = team.length > 1
  return (
    <div className="page">
      <section className="sec first">
        <div className="container">
          <h1>{l(TX.title)}</h1>
          <p className="statement wide">{l(PRODUCT.about.mission)}</p>
          <p className="lead">{l(PRODUCT.about.story)}</p>
        </div>
      </section>
      <section className="sec">
        <div className="container">
          <h2 className="opens">{l(TX.values)}</h2>
          <ol className="rows">
            {PRODUCT.about.values.map((v) => (
              <li key={v.title.en}>
                <h3>{l(v.title)}</h3>
                <p>{l(v.text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      {showTeam && (
        <section className="sec">
          <div className="container split-head opens">
            <h2>{l(TX.team)}</h2>
            <ul className="team">
              {team.map((m) => (
                <li key={m.name}>
                  <b>{m.name}</b>
                  <span>{l(m.role)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section className="band ink">
        <div className="container split-head">
          <h2>{l(TX.talk)}</h2>
          <div>
            <a className="btn on-ink" href="#/contact">
              {l(TX.talkGo)}
            </a>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  )
}
