import { PlanSvg } from '../ui/PlanSvg'
import { memo, useState, useLayoutEffect, useRef } from 'react'
import { BUILDINGS, formatMNT, forSale, MULTI } from '../data/building'
import { useT } from '../i18n'
import { unitLink } from '../route'
import { savedKey, useStore } from '../store'
import { IconHeart } from './icons'
import { useL } from './useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const TX = {
  rooms: t2('Өрөөний тоо', 'Rooms'),
  floor: t2('Давхар', 'Floor'),
  area: t2('Талбай', 'Size'),
  sort: t2('Эрэмбэлэх', 'Sort by'),
  all: t2('Бүгд', 'All'),
  nRooms: t2('{n} өрөө', '{n} rooms'),
  building: t2('{n}-р байр', 'Building {n}'),
  floorN: t2('{n} давхар', 'Floor {n}'),
  apt: t2('{n} тоот', 'No. {n}'),
  price: t2('Үнэ', 'Price'),
  cheap: t2('Хямдаас үнэтэй', 'Lowest price'),
  large: t2('Томоос жижиг', 'Largest first'),
  high: t2('Дээд давхраас', 'Highest floor'),
  found: t2('{n} сул орон сууц олдлоо', '{n} available apartments'),
  none: t2('Ийм орон сууц одоо алга. Сонголтоо өөрчилж үзнэ үү.', 'No apartment matches. Try changing the filters.'),
  reset: t2('Шүүлтийг арилгах', 'Clear filters'),
  open: t2('3D-ээр үзэх', 'See in 3D'),
  more: t2('Цааш үзэх', 'Show more'),
}
type Range = [number, number]
const FLOORS: Range[] = [[2, 6], [7, 12], [13, 99]]
const AREAS: Range[] = [[0, 45], [45, 60], [60, 80], [80, 9999]]
const PAGE = 8
const PlanPreview = memo(PlanSvg)

/** The available apartments, by rooms, floor and size. Each one opens itself in 3D. */
export function ApartmentFinder({ rooms, setRooms, cinematic = false }: { cinematic?: boolean; rooms: number | null; setRooms: (n: number | null) => void }) {
  const l = useL()
  const t = useT()
  useStore((s) => s.dataVersion)
  const saved = useStore((s) => s.saved)
  const toggle = useStore((s) => s.toggleSaved)
  const lang = useStore(s => s.lang)
  const mn = lang === 'mn'
  const previous = useRef(cinematic ? history.state?.finder : undefined).current
  const [building, setBuilding] = useState<string>(previous?.building ?? '')
  const [floor, setFloor] = useState<number>(previous?.floor ?? -1)
  const [area, setArea] = useState<number>(previous?.area ?? -1)
  const [sort, setSort] = useState<'price' | 'area' | 'floor'>(previous?.sort ?? 'price')
  const [shown, setShown] = useState<number>(previous?.shown ?? PAGE)
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const pane = root.current?.closest('main')
    if (pane && previous) pane.scrollTop = previous.scroll
  }, [previous])

  // Save on this history entry only. A new visit starts with fresh filters.
  const remember = () => {
    if (!cinematic) return
    const scroll = root.current?.closest('main')?.scrollTop ?? 0
    history.replaceState({ ...history.state, finder: { rooms, floor, area, building, sort, shown, scroll } }, '')
  }
  const n = (s: { mn: string; en: string }, v: string | number) => l(s).replace('{n}', String(v))

  const all = BUILDINGS.flatMap((b) => b.units.filter(forSale).map((u) => ({ b, u }))).filter(({ u }) => u.status === 'available')
  const counts = [...new Set(all.map(({ u }) => u.roomCount))].sort((a, b) => a - b)
  const topFloor = Math.max(...all.map(({ u }) => u.floor))
  const buildings = BUILDINGS.filter(b => all.some(item => item.b === b))
  const filtered = sort !== 'price' || rooms !== null || floor !== -1 || area !== -1 || building !== ''
  const list = all
    .filter(({ b }) => !building || b.id === building)
    .filter(({ u }) => rooms === null || u.roomCount === rooms)
    .filter(({ u }) => floor < 0 || (u.floor >= FLOORS[floor][0] && u.floor <= FLOORS[floor][1]))
    .filter(({ u }) => area < 0 || (u.area >= AREAS[area][0] && u.area < AREAS[area][1]))
    .sort((a, b) => (sort === 'price' ? a.u.price - b.u.price : sort === 'area' ? b.u.area - a.u.area : b.u.floor - a.u.floor) || a.u.price - b.u.price)

  const change = (f: () => void) => {
    f()
    setShown(PAGE)
  }
  const reset = () => change(() => { if (cinematic) setSort('price'); setBuilding(''); setRooms(null); setFloor(-1); setArea(-1) })
  const floorText = ([a, b]: Range) => (b === 99 ? `${a}–${topFloor}` : `${a}–${b}`)
  const areaText = ([a, b]: Range) => (a === 0 ? `< ${b} м²` : b === 9999 ? `${a}+ м²` : `${a}–${b} м²`)

  return (
    <div className="finder" ref={root}>
      <div className="finder-bar">
        <div className="finder-rooms" role="group" aria-label={l(TX.rooms)}>
          {[null, ...counts].map((c) => (
            <button key={String(c)} type="button" className={rooms === c ? 'chip on' : 'chip'} aria-pressed={rooms === c} onClick={() => change(() => setRooms(c))}>
              {c === null ? l(TX.all) : (!mn && c === 1 ? '1 room' : n(TX.nRooms, c))}
            </button>
          ))}
        </div>
        {cinematic && MULTI && <label>
          <span>{mn ? 'Байр' : 'Building'}</span>
          <select value={building} onChange={e => change(() => setBuilding(e.target.value))}>
            <option value="">{l(TX.all)}</option>
            {buildings.map(b => <option key={b.id} value={b.id}>{n(TX.building, b.label)}</option>)}
          </select>
        </label>}
        <label>
          <span>{l(TX.floor)}</span>
          <select value={floor} onChange={(e) => change(() => setFloor(Number(e.target.value)))}>
            <option value={-1}>{l(TX.all)}</option>
            {FLOORS.filter((r) => r[0] <= topFloor).map((r, i) => (
              <option key={i} value={i}>{floorText(r)}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{l(TX.area)}</span>
          <select value={area} onChange={(e) => change(() => setArea(Number(e.target.value)))}>
            <option value={-1}>{l(TX.all)}</option>
            {AREAS.map((r, i) => (
              <option key={i} value={i}>{areaText(r)}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{l(TX.sort)}</span>
          <select value={sort} onChange={(e) => change(() => setSort(e.target.value as typeof sort))}>
            <option value="price">{cinematic && mn ? 'Үнэ өсөх' : l(TX.cheap)}</option>
            <option value="area">{cinematic && mn ? 'Талбай буурах' : l(TX.large)}</option>
            <option value="floor">{cinematic && mn ? 'Дээд давхар' : l(TX.high)}</option>
          </select>
        </label>
      </div>
      {cinematic && <div className="catalogue-meta">
        <strong role="status">{mn ? list.length+' үр дүн' : list.length+' results'}</strong>
        <span>{mn ? 'Үнэ, сул эсэх нь жишээ.' : 'Prices and availability are examples.'}</span>
        {filtered && <button onClick={reset}>{l(TX.reset)} ×</button>}
      </div>}
      {(!cinematic || !list.length) && <p className="finder-count" role="status">{list.length ? n(TX.found, list.length) : l(TX.none)}</p>}
      <ul className="finder-list">
        {list.slice(0, shown).map(({ b, u }) => {
          const key = savedKey(b.id, u.id)
          const on = saved.includes(key)
          return (
            <li key={key}>
              {cinematic ? <a className="catalogue-card" href={unitLink('', b.id, u.id)} onClick={remember}>
                <div className="catalogue-plan" aria-hidden="true"><PlanPreview b={b} highlight={u} lang={lang}/></div>
                <span className="catalogue-where">{n(TX.building, b.label)}　/　{n(TX.floorN, u.floor)}</span>
                <strong>{n(TX.apt, u.id)}</strong>
                <span>{!mn && u.roomCount === 1 ? '1 room' : n(TX.nRooms, u.roomCount)}　·　{u.area.toFixed(2)} {mn ? 'м²' : 'm²'}</span>
                <span className="catalogue-price">{mn ? 'Жишээ үнэ' : 'Sample price'} <em>{formatMNT(u.price)}</em></span>
                <span className="catalogue-open">{l(TX.open)} <span aria-hidden="true">→</span></span>
              </a> : <a href={unitLink('', b.id, u.id)}>
                <b>{n(TX.nRooms, u.roomCount)}</b>
                <span className="where">{MULTI ? `${n(TX.building, b.label)}, ` : ''}{n(TX.floorN, u.floor)}, {n(TX.apt, u.id)}</span>
                <span className="size">{u.area} м²</span>
                <span className="cost">{formatMNT(u.price)}</span>
                <span className="open">{l(TX.open)}</span>
              </a>}
              <button type="button" className={on ? 'icon-btn heart on' : 'icon-btn heart'} aria-pressed={on} onClick={() => toggle(b.id, u.id)} aria-label={t(on ? 'unsaveUnit' : 'saveUnit') + ' ' + n(TX.building, b.label) + ' ' + u.id} title={t(on ? 'unsaveUnit' : 'saveUnit')}>
                <IconHeart size={20} />
              </button>
            </li>
          )
        })}
      </ul>
      {list.length > shown && (
        <button type="button" className="btn" onClick={() => setShown((s) => s + PAGE * 2)}>
          {l(TX.more)} ({list.length - shown})
        </button>
      )}
      {!list.length && !cinematic && (
        <button type="button" className="btn" onClick={reset}>{l(TX.reset)}</button>
      )}
    </div>
  )
}
