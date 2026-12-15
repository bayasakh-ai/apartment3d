import QRCode from 'qrcode'
import { useEffect, useMemo, useState } from 'react'
import { BUILDINGS, COMPLEX, MULTI, SOURCE, formatMNT, type Unit } from '../data/building'
import { VIEWER, floorLink, unitLink } from '../route'
import { localName } from '../i18n'
import { useStore } from '../store'
import { PlanSvg } from '../ui/PlanSvg'
import './qr.css'

type Mode = 'units' | 'floors'

const TXT = {
  mn: {
    title: 'Брошюрт зориулсан QR код',
    base: 'Сайтын хаяг',
    mode: 'Төрөл',
    units: 'Байр бүрээр',
    floors: 'Давхар бүрээр',
    which: 'Давхар',
    all: 'Бүгд',
    print: 'Хэвлэх',
    scan: 'Утсаараа уншуулж 3D-ээр үзээрэй',
    unit: '{n} тоот',
    floor: '{n} давхар',
    rooms: '{n} өрөө',
    price: 'Үнэ',
    showPrice: 'Үнэ харуулах',
    svg: 'QR татах (SVG)',
    png: 'QR татах (PNG)',
    importedWarn:
      'Анхаар: та өөрийн оруулсан барилгыг үзэж байна. QR кодыг уншуулахад сайт дээр нийтлэгдсэн барилга нээгдэнэ. Эхлээд барилгаа нийтлүүлнэ үү.',
    back: '← Үзүүлэгч рүү',
    count: '{n} карт',
  },
  en: {
    title: 'QR codes for brochures',
    base: 'Site address',
    mode: 'Cards',
    units: 'One per apartment',
    floors: 'One per floor',
    which: 'Floors',
    all: 'All',
    print: 'Print',
    scan: 'Scan with your phone to see it in 3D',
    unit: 'Unit {n}',
    floor: 'Floor {n}',
    rooms: '{n}-room',
    price: 'Price',
    showPrice: 'Show price',
    svg: 'Download QR (SVG)',
    png: 'Download QR (PNG)',
    importedWarn:
      'Note: you are viewing your own imported building. Scanning a code opens the building published on the site, so publish this building first.',
    back: '← Viewer',
    count: '{n} cards',
  },
}

function download(name: string, url: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
}

function QrCard({ url, title, sub, plan, fileName, tx }: { url: string; title: string; sub: string; plan: React.ReactNode; fileName: string; tx: (typeof TXT)['mn'] }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#111111', light: '#ffffff' } }).then(setSvg)
  }, [url])

  const savePng = async () => {
    const data = await QRCode.toDataURL(url, { margin: 2, width: 1200, errorCorrectionLevel: 'M' })
    download(`${fileName}.png`, data)
  }
  const saveSvg = () => download(`${fileName}.svg`, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })))

  return (
    <article className="qr-card">
      <div className="qr-plan">{plan}</div>
      <div className="qr-info">
        <div>
          <h2>{title}</h2>
          <p>{sub}</p>
        </div>
        <div className="qr-code">
          {/* SVG markup produced by the qrcode library from our own URL */}
          <div className="qr-svg" dangerouslySetInnerHTML={{ __html: svg }} />
          <small>{tx.scan}</small>
          <code>{url.replace(/^https?:\/\//, '')}</code>
        </div>
      </div>
      <div className="qr-actions no-print">
        <button onClick={saveSvg}>{tx.svg}</button>
        <button onClick={savePng}>{tx.png}</button>
      </div>
    </article>
  )
}

export function QrPage() {
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  const tx = TXT[lang]
  const f = (s: string, n: string | number) => s.replace('{n}', String(n))
  const [base, setBase] = useState(`${window.location.origin}${window.location.pathname}`)
  const [mode, setMode] = useState<Mode>('units')
  const [floorSel, setFloorSel] = useState<number | null>(null)
  const [buildingId, setBuildingId] = useState(BUILDINGS[0].id)
  const b = BUILDINGS.find((x) => x.id === buildingId) ?? BUILDINGS[0]
  const bName = MULTI ? `${COMPLEX.name} · ${lang === 'mn' ? `${b.label}-р байр` : `Building ${b.label}`}` : COMPLEX.name
  const [showPrice, setShowPrice] = useState(false)

  const floors = b.floors.filter((fl) => fl.units.length)
  const selected = floorSel === null ? floors : floors.filter((fl) => fl.number === floorSel)
  const root = base.replace(/#.*$/, '').replace(/\/?$/, '/')

  const cards = useMemo(() => {
    if (mode === 'floors')
      return selected.map((fl) => ({
        key: `f${fl.number}`,
        url: floorLink(root, b.id, fl.number),
        title: `${bName} · ${f(tx.floor, fl.number)}`,
        sub: fl.units.map((u) => `${u.id}: ${f(tx.rooms, u.roomCount)} ${u.area} м²`).join(' · '),
        plan: <PlanSvg b={b} floorUnits={fl.units} lang={lang} />,
        file: `${MULTI ? `b${b.id}-` : ''}floor-${fl.number}-qr`,
      }))
    return selected.flatMap((fl) =>
      fl.units.map((u: Unit) => ({
        key: u.id,
        url: unitLink(root, b.id, u.id),
        title: `${f(tx.unit, u.id)} · ${f(tx.rooms, u.roomCount)} · ${u.area} м²`,
        sub: `${bName} · ${f(tx.floor, u.floor)} · ${u.rooms.map((r) => `${localName(r.name, lang)} ${r.area.toFixed(1)} м²`).join(', ')}${showPrice ? ` · ${tx.price}: ${formatMNT(u.price)}` : ''}`,
        plan: <PlanSvg b={b} highlight={u} lang={lang} />,
        file: `${MULTI ? `b${b.id}-` : ''}unit-${u.id}-qr`,
      })),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, floorSel, root, lang, showPrice, buildingId])

  return (
    <div className="qr-page">
      <header className="qr-top no-print">
        <a href={VIEWER}>{tx.back}</a>
        <b>{tx.title}</b>
        <div className="lang">
          {(['mn', 'en'] as const).map((l) => (
            <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <section className="qr-controls no-print">
        <label>
          {tx.base}
          <input value={base} onChange={(e) => setBase(e.target.value)} />
        </label>
        <label>
          {tx.mode}
          <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
            <option value="units">{tx.units}</option>
            <option value="floors">{tx.floors}</option>
          </select>
        </label>
        {MULTI && (
          <label>
            {lang === 'mn' ? 'Байр' : 'Building'}
            <select
              value={buildingId}
              onChange={(e) => {
                setBuildingId(e.target.value)
                setFloorSel(null)
              }}
            >
              {BUILDINGS.map((x) => (
                <option key={x.id} value={x.id}>
                  {lang === 'mn' ? `${x.label}-р байр` : `Building ${x.label}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {tx.which}
          <select value={floorSel ?? ''} onChange={(e) => setFloorSel(e.target.value ? +e.target.value : null)}>
            <option value="">{tx.all}</option>
            {floors.map((fl) => (
              <option key={fl.number} value={fl.number}>
                {f(tx.floor, fl.number)}
              </option>
            ))}
          </select>
        </label>
        {mode === 'units' && (
          <label className="row">
            <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} /> {tx.showPrice}
          </label>
        )}
        <button className="primary-btn" onClick={() => window.print()}>
          {tx.print} · {f(tx.count, cards.length)}
        </button>
        {SOURCE === 'imported' && <p className="warn">{tx.importedWarn}</p>}
      </section>

      <main className="qr-grid">
        {cards.map((c) => (
          <QrCard key={c.key} url={c.url} title={c.title} sub={c.sub} plan={c.plan} fileName={c.file} tx={tx} />
        ))}
      </main>
    </div>
  )
}
