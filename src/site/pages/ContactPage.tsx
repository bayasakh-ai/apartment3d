import { DEFAULT_PROJECT, PRODUCT } from '../../content/site'
import { useT } from '../../i18n'
import { useStore } from '../../store'
import { ContactForm } from '../ContactForm'
import { SiteFooter } from '../Footer'
import { useL } from '../useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const TX = {
  title: t2('Төслөө эхлүүлье', 'Let’s start your project'),
  sub: t2('Компанийн нэр, утсаа үлдээвэл бид залгаж, демог тань дээр очиж үзүүлнэ.', 'Leave your company name and phone; we will call and show you the demo in person.'),
  buyer: t2('Байр худалдан авах гэж байна уу?', 'Buying an apartment?'),
  buyerLine: t2('Төслийн борлуулалтын албатай шууд холбогдоно уу.', 'Contact the project’s sales office directly.'),
  buyerGo: t2('{p}, борлуулалт', '{p} sales'),
}

/** Bayasakh3D contact: for developers. Buyers are sent to the project's sales office. */
export function ContactPage() {
  const t = useT()
  const l = useL()
  useStore((s) => s.lang)
  const c = PRODUCT.contact
  return (
    <div className="page">
      <section className="sec first">
        <div className="container form-split">
          <div>
            <h1>{l(TX.title)}</h1>
            <p className="lead">{l(TX.sub)}</p>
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
              <dt>{t('address')}</dt>
              <dd>{l(c.address)}</dd>
              <dt>{t('hours')}</dt>
              <dd>{l(c.hours)}</dd>
            </dl>
          </div>
          <div className="form-well">
            <ContactForm topic="developer" withCompany />
          </div>
        </div>
      </section>
      <section className="sec well tight">
        <div className="container split-head">
          <h2 className="h3">{l(TX.buyer)}</h2>
          <p>
            {l(TX.buyerLine)}{' '}
            <a href={`#/p/${DEFAULT_PROJECT.slug}/contact`}>{l(TX.buyerGo).replace('{p}', l(DEFAULT_PROJECT.name))}</a>
          </p>
        </div>
      </section>
      <SiteFooter />
    </div>
  )
}
