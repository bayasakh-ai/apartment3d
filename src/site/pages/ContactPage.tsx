import { PRODUCT, PROJECTS, type Contact } from '../../content/site'
import { useT } from '../../i18n'
import { useStore } from '../../store'
import { ContactForm } from '../ContactForm'
import { SiteFooter } from '../Footer'
import { IconClock, IconMail, IconPhone, IconPin } from '../icons'
import { useL } from '../useL'

export function ContactCard({ title, c }: { title: string; c: Contact }) {
  const t = useT()
  const l = useL()
  return (
    <article className="contact-card">
      <h3>{title}</h3>
      <a href={`tel:${c.phone.replace(/\s/g, '')}`}>
        <IconPhone size={18} /> {c.phone}
      </a>
      {c.phone2 && (
        <a href={`tel:${c.phone2.replace(/\s/g, '')}`}>
          <IconPhone size={18} /> {c.phone2}
        </a>
      )}
      <a href={`mailto:${c.email}`}>
        <IconMail size={18} /> {c.email}
      </a>
      <span>
        <IconPin size={18} /> {l(c.address)}
      </span>
      <span>
        <IconClock size={18} /> {l(c.hours)}
      </span>
      <a className="link-arrow" href={c.mapUrl} target="_blank" rel="noreferrer">
        {t('showMap')} →
      </a>
    </article>
  )
}

const TX = {
  title: { mn: 'Бидэнтэй холбогдох', en: 'Get in touch' },
  sub: { mn: 'Асуулт байна уу? Мессеж үлдээвэл бид эргэн холбогдоно.', en: 'Questions? Leave a message and we will call you back.' },
  sales: { mn: '{p} — борлуулалт', en: '{p} — sales' },
  company: { mn: 'Компани', en: 'Company' },
}

export function ContactPage() {
  const l = useL()
  const lang = useStore((s) => s.lang)
  return (
    <div className="page">
      <section className="block narrow">
        <h1>{TX.title[lang]}</h1>
        <p className="lead">{TX.sub[lang]}</p>
      </section>
      <section className="block narrow contact-layout">
        <ContactForm topic="general" withCompany />
        <div className="contact-cards">
          <ContactCard title={`${PRODUCT.name} · ${TX.company[lang]}`} c={PRODUCT.contact} />
          {PROJECTS.map((p) => (
            <ContactCard key={p.slug} title={TX.sales[lang].replace('{p}', l(p.name))} c={p.developer.contact} />
          ))}
        </div>
      </section>
      <SiteFooter />
    </div>
  )
}
