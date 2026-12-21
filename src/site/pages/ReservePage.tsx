import { useState } from 'react'
import { DEFAULT_PROJECT } from '../../content/site'
import { formatMNT, getBuilding, MULTI, SCOPE } from '../../data/building'
import { useName } from '../../i18n'
import { unitLink } from '../../route'
import { useStore } from '../../store'
import { PlanSvg } from '../../ui/PlanSvg'
import { ShowroomFooter } from '../Footer'
import { useL } from '../useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const TX = {
  title: t2('Онлайн захиалга', 'Reserve online'),
  test: t2('Туршилтын хувилбар. Төлбөр авахгүй, иргэний үнэмлэхний дугаар асуухгүй. Захиалгыг борлуулалтын ажилтан утсаар баталгаажуулна.', 'Test version. No payment is taken and no ID number is asked. The sales team confirms each reservation by phone.'),
  steps: [t2('Айл', 'Apartment'), t2('Таны мэдээлэл', 'Your details'), t2('Баталгаажуулалт', 'Identity check'), t2('Гэрээ', 'Agreement')],
  step: t2('{n}-р алхам, нийт 4', 'Step {n} of 4'),
  notFound: t2('Ийм айл олдсонгүй. 3D дээрээс айлаа дахин сонгоно уу.', 'This apartment was not found. Choose it again in 3D.'),
  notFree: t2('Энэ айл одоо сул биш байна.', 'This apartment is not available now.'),
  back3d: t2('3D руу буцах', 'Back to 3D'),
  building: t2('Байр', 'Building'),
  unit: t2('Тоот', 'Apartment'),
  floor: t2('Давхар', 'Floor'),
  rooms: t2('Өрөө', 'Rooms'),
  area: t2('Талбай', 'Area'),
  price: t2('Үнэ', 'Price'),
  hold: t2('Захиалгын хугацаа', 'Held for'),
  holdV: t2('7 хоног', '7 days'),
  fee: t2('Захиалгын төлбөр', 'Reservation fee'),
  feeV: t2('Туршилтад 0 ₮', 'MNT 0 while testing'),
  next: t2('Үргэлжлүүлэх', 'Continue'),
  back: t2('Буцах', 'Back'),
  name: t2('Овог нэр', 'Full name'),
  phone: t2('Утас', 'Phone'),
  email: t2('И-мэйл', 'Email'),
  where: t2('Хаана амьдардаг вэ', 'Where you live'),
  inMn: t2('Монголд', 'In Mongolia'),
  abroad: t2('Гадаадад', 'Abroad'),
  country: t2('Улс', 'Country'),
  note: t2('Нэмэлт тайлбар', 'Anything to add'),
  phoneHint: t2('Гадаадаас бол улсын кодтой нь, жишээ нь +82…', 'From abroad, include the country code, e.g. +82…'),
  verifyHead: t2('ДАН системээр баталгаажуулах', 'Verify with the DAN system'),
  verifyText: t2('Удахгүй та ДАН-аар нэвтэрч, утасныхаа камераар царайгаа баталгаажуулан захиалгаа гадаадаас ч хийх боломжтой болно. Одоогоор энэ алхмыг борлуулалтын ажилтан утсаар хийнэ.', 'Soon you will sign in with DAN and confirm your face with your phone camera, so you can reserve from abroad. For now the sales team does this step by phone.'),
  verifySoon: t2('Удахгүй нэмэгдэнэ', 'Coming soon'),
  verifySkip: t2('Утсаар баталгаажуулна', 'Verify by phone instead'),
  agreeHead: t2('Урьдчилсан захиалгын гэрээ', 'Reservation agreement'),
  agreeSample: t2('Жишээ гэрээ. Хууль зүйн хүчингүй, жинхэнэ гэрээг борлуулалтын албанд байгуулна.', 'Sample agreement, not legally binding. The real agreement is signed at the sales office.'),
  agreeCheck: t2('Гэрээтэй танилцсан бөгөөд мэдээллээ борлуулалтын албанд дамжуулахыг зөвшөөрч байна.', 'I have read the agreement and agree to my details being sent to the sales office.'),
  send: t2('Захиалга илгээх', 'Send reservation'),
  sending: t2('Илгээж байна…', 'Sending…'),
  doneHead: t2('Захиалга хүлээн авлаа', 'Reservation received'),
  doneRef: t2('Захиалгын дугаар', 'Reference'),
  doneText: t2('Борлуулалтын ажилтан тантай холбогдож, захиалгыг баталгаажуулна. Тэр хүртэл айл бусдад захиалагдаж болно.', 'The sales team will contact you to confirm. Until then the apartment can still be reserved by someone else.'),
  doneBack: t2('Төсөл рүү буцах', 'Back to the project'),
  errInvalid: t2('Нэр, утсаа шалгана уу.', 'Check your name and phone.'),
  errTaken: t2('Энэ айлыг саяхан өөр хүн захиалсан байна.', 'Someone has just reserved this apartment.'),
  errRate: t2('Хэт олон удаа илгээлээ. Түр хүлээгээд дахин оролдоно уу.', 'Too many attempts. Please wait and try again.'),
  errOffline: t2('Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.', 'Could not send. Check your connection and try again.'),
}

type Details = { name: string; phone: string; email: string; abroad: boolean; country: string; note: string; website: string }

function Agreement({ d, rows }: { d: Details; rows: [string, string][] }) {
  const l = useL()
  const p = DEFAULT_PROJECT
  const lang = useStore((s) => s.lang)
  const mn = lang === 'mn'
  return (
    <article className="agreement" aria-label={l(TX.agreeHead)}>
      <p className="agreement-flag">{l(TX.agreeSample)}</p>
      <h3>{l(TX.agreeHead)}</h3>
      <ol>
        <li>{mn ? `Талууд: «${p.developer.name}» (цаашид «Гүйцэтгэгч») болон ${d.name || '…'} (цаашид «Захиалагч»).` : `Parties: "${p.developer.name}" (the Developer) and ${d.name || '…'} (the Buyer).`}</li>
        <li>
          {mn ? 'Захиалгын зүйл: ' : 'Subject: '}
          {rows.map(([k, v]) => `${k} ${v}`).join(', ')}.
        </li>
        <li>{mn ? 'Гүйцэтгэгч энэ айлыг захиалга баталгаажсанаас хойш 7 хоног бусдад худалдахгүй.' : 'The Developer holds the apartment for 7 days from confirmation.'}</li>
        <li>{mn ? 'Захиалагч 7 хоногийн дотор борлуулалтын албанд худалдах-худалдан авах гэрээ байгуулж, урьдчилгаа төлбөрөө төлнө.' : 'Within 7 days the Buyer signs the sale agreement at the sales office and pays the down payment.'}</li>
        <li>{mn ? 'Хугацаандаа гэрээ байгуулаагүй бол захиалга цуцлагдана.' : 'If no agreement is signed in time, the reservation lapses.'}</li>
        <li>{mn ? 'Үнэ гэрээ байгуулах өдрийн үнээр тогтоогдож, дараа нь өөрчлөгдөхгүй.' : 'The price is fixed on the day the agreement is signed.'}</li>
      </ol>
    </article>
  )
}

/** #/p/<project>/reserve/<building>/<unit>: a test reservation in four steps. */
export function ReservePage({ building, unit }: { building: string; unit: string }) {
  const l = useL()
  const nm = useName()
  const lang = useStore((s) => s.lang)
  useStore((s) => s.dataVersion)
  const b = getBuilding(building)
  const u = b && b.id === building ? b.findUnit(unit) : null
  const [step, setStep] = useState(0)
  const [d, setD] = useState<Details>({ name: '', phone: '', email: '', abroad: false, country: '', note: '', website: '' })
  const [agree, setAgree] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'invalid' | 'taken' | 'rate' | 'offline'>('idle')
  const [ref, setRef] = useState<string | null>(null)
  const base = `#/p/${DEFAULT_PROJECT.slug}`

  if (!b || !u) {
    return (
      <div className="page">
        <section className="sec first">
          <div className="container">
            <h1>{l(TX.title)}</h1>
            <p className="lead">{l(TX.notFound)}</p>
            <div className="actions">
              <a className="btn primary" href={`${base}/3d`}>
                {l(TX.back3d)}
              </a>
            </div>
          </div>
        </section>
        <ShowroomFooter />
      </div>
    )
  }

  const rows: [string, string][] = [
    ...(MULTI ? ([[l(TX.building), b.label]] as [string, string][]) : []),
    [l(TX.unit), u.id],
    [l(TX.floor), String(u.floor)],
    [l(TX.rooms), `${u.roomCount} (${nm(u.name)})`],
    [l(TX.area), `${u.area} м²`],
    [l(TX.price), formatMNT(u.price)],
  ]
  const free = u.status === 'available'

  const submit = async () => {
    setState('sending')
    try {
      const r = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...d, project: DEFAULT_PROJECT.slug, building: `${SCOPE}${b.id}`, unit: u.id, price: u.price, lang, page: window.location.href }),
      })
      if (r.ok) {
        const j = (await r.json()) as { ref: string }
        setRef(j.ref)
        setState('idle')
        return
      }
      setState(r.status === 409 ? 'taken' : r.status === 429 ? 'rate' : r.status === 400 ? 'invalid' : 'offline')
    } catch {
      setState('offline')
    }
  }
  const err = state === 'invalid' ? TX.errInvalid : state === 'taken' ? TX.errTaken : state === 'rate' ? TX.errRate : state === 'offline' ? TX.errOffline : null

  if (ref) {
    return (
      <div className="page">
        <section className="sec first">
          <div className="container form-split">
            <div>
              <h1>{l(TX.doneHead)}</h1>
              <p className="lead">{l(TX.doneText)}</p>
              <div className="actions">
                <a className="btn primary" href={base}>
                  {l(TX.doneBack)}
                </a>
              </div>
            </div>
            <dl className="spec big-ref">
              <dt>{l(TX.doneRef)}</dt>
              <dd className="ref">{ref}</dd>
              {rows.map(([k, v]) => (
                <div key={k} className="spec-pair">
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <ShowroomFooter />
      </div>
    )
  }

  const detailsOk = d.name.trim().length > 1 && /^[+\d][\d\s-]{5,}$/.test(d.phone.trim()) && (!d.abroad || d.country.trim().length > 1)

  return (
    <div className="page">
      <section className="sec first">
        <div className="container">
          <h1>{l(TX.title)}</h1>
          <p className="lead">{l(TX.test)}</p>
        </div>
      </section>
      <section className="sec tight">
        <div className="container reserve">
          <ol className="reserve-steps" aria-label={l(TX.title)}>
            {TX.steps.map((s, i) => (
              <li key={i} className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>
                {l(s)}
              </li>
            ))}
          </ol>
          <div className="reserve-body">
            <p className="step-of">{l(TX.step).replace('{n}', String(step + 1))}</p>

            {step === 0 && (
              <div className="reserve-apt">
                <div className="reserve-plan">
                  <PlanSvg b={b} highlight={u} lang={lang} />
                </div>
                <dl className="spec">
                  {rows.map(([k, v]) => (
                    <div key={k} className="spec-pair">
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                  <div className="spec-pair">
                    <dt>{l(TX.hold)}</dt>
                    <dd>{l(TX.holdV)}</dd>
                  </div>
                  <div className="spec-pair">
                    <dt>{l(TX.fee)}</dt>
                    <dd>{l(TX.feeV)}</dd>
                  </div>
                </dl>
                {!free && <p className="err">{l(TX.notFree)}</p>}
                <div className="actions">
                  <button type="button" className="btn primary" disabled={!free} onClick={() => setStep(1)}>
                    {l(TX.next)}
                  </button>
                  <a className="btn" href={unitLink('', b.id, u.id)}>
                    {l(TX.back3d)}
                  </a>
                </div>
              </div>
            )}

            {step === 1 && (
              <form
                className="fields"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (detailsOk) setStep(2)
                }}
              >
                <label>
                  <span>{l(TX.name)}</span>
                  <input required maxLength={80} autoComplete="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
                </label>
                <label>
                  <span>{l(TX.phone)}</span>
                  <input required maxLength={30} inputMode="tel" autoComplete="tel" pattern="[+0-9][0-9 \-]{5,}" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} aria-describedby="phone-hint" />
                  <small id="phone-hint">{l(TX.phoneHint)}</small>
                </label>
                <label>
                  <span>{l(TX.email)}</span>
                  <input type="email" maxLength={120} autoComplete="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} />
                </label>
                <fieldset className="choice">
                  <legend>{l(TX.where)}</legend>
                  <label>
                    <input type="radio" name="where" checked={!d.abroad} onChange={() => setD({ ...d, abroad: false })} />
                    <span>{l(TX.inMn)}</span>
                  </label>
                  <label>
                    <input type="radio" name="where" checked={d.abroad} onChange={() => setD({ ...d, abroad: true })} />
                    <span>{l(TX.abroad)}</span>
                  </label>
                </fieldset>
                {d.abroad && (
                  <label>
                    <span>{l(TX.country)}</span>
                    <input required maxLength={60} autoComplete="country-name" value={d.country} onChange={(e) => setD({ ...d, country: e.target.value })} />
                  </label>
                )}
                <label>
                  <span>{l(TX.note)}</span>
                  <textarea rows={3} maxLength={600} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} />
                </label>
                <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" value={d.website} onChange={(e) => setD({ ...d, website: e.target.value })} />
                <div className="actions">
                  <button type="submit" className="btn primary">
                    {l(TX.next)}
                  </button>
                  <button type="button" className="btn" onClick={() => setStep(0)}>
                    {l(TX.back)}
                  </button>
                </div>
              </form>
            )}

            {step === 2 && (
              <div className="verify">
                <h2 className="h3">{l(TX.verifyHead)}</h2>
                <p>{l(TX.verifyText)}</p>
                <div className="actions">
                  <button type="button" className="btn" disabled>
                    {l(TX.verifySoon)}
                  </button>
                  <button type="button" className="btn primary" onClick={() => setStep(3)}>
                    {l(TX.verifySkip)}
                  </button>
                  <button type="button" className="btn link" onClick={() => setStep(1)}>
                    {l(TX.back)}
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="agree">
                <Agreement d={d} rows={rows} />
                <label className="check">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span>{l(TX.agreeCheck)}</span>
                </label>
                {err && <p className="err" role="alert">{l(err)}</p>}
                <div className="actions">
                  <button type="button" className="btn primary" disabled={!agree || state === 'sending'} onClick={submit}>
                    {state === 'sending' ? l(TX.sending) : l(TX.send)}
                  </button>
                  <button type="button" className="btn" onClick={() => setStep(2)}>
                    {l(TX.back)}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
      <ShowroomFooter />
    </div>
  )
}
