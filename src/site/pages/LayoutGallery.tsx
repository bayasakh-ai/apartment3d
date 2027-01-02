import { useRef, useState } from 'react'
import { tourForSlot } from '../../content/tours'
import { BUILDINGS, forSale, formatMNT } from '../../data/building'
import { unitLink } from '../../route'
import { renderedPlanFor } from '../../scene/renderedPlan'
import { useStore } from '../../store'
import { IconHeart } from '../icons'

const featured = ['B', 'F', 'A', 'E']
const favoritesKey = 'apt3d-sample-layouts'

function ExpandIcon() {
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3 13L13 3M4 3H13V12" stroke="currentColor" strokeWidth="1.6"/>
  </svg>
}

function loadFavorites(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]')
    return featured.filter(id => Array.isArray(ids) && ids.includes(id))
  } catch { return [] }
}

// An apartment letter alone does not establish that this floor uses the illustrated plan.
function layouts() {
  const homes = BUILDINGS.flatMap(b => b.units.filter(forSale).map(u => ({ b, u })))
  return featured.flatMap(id => {
    const tour = tourForSlot('sample', id)
    if (!tour?.plan || !tour.cover) return []
    const matches = homes.filter(({ b, u }) => u.slot === id && renderedPlanFor(b, u)?.tour === tour)
    const sample = matches[0]?.u
    if (!sample) return []
    const available = matches.filter(({ u }) => u.status === 'available' &&
      u.roomCount === sample.roomCount && u.area === sample.area)
      .sort((a, b) => a.u.price - b.u.price || a.u.floor - b.u.floor)
    return [{ id, tourId: tour.id, plan: tour.plan, cover: tour.cover, sample, available }]
  })
}

export function LayoutGallery({ slot, base }: { slot: string; base: string }) {
  useStore(s => s.dataVersion)
  const mn = useStore(s => s.lang) === 'mn'
  const t = (a: string, b: string) => mn ? a : b
  const [favorites, setFavorites] = useState(loadFavorites)
  const [filter, setFilter] = useState('all')
  const [expanded, setExpanded] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const items = layouts()
  const selected = items.find(x => x.id === slot)
  const title = (id: string) => t(id+' төрөл', 'Type '+id)
  const note = t('Үнэ, сул эсэх нь жишээ.', 'Prices and availability are examples.')
  const facts = (x: typeof items[number]) => [x.sample.roomCount, t('өрөө','rooms'), ' · ', x.sample.area.toFixed(2), t('м²','m²')].join(' ')
  const detail = (id: string) => base+'/layouts/'+id
  const toggle = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id]
    setFavorites(next)
    try { localStorage.setItem(favoritesKey, JSON.stringify(next)) } catch { /* in-memory only */ }
  }
  const tour = (x: typeof items[number]) => (
    <a className="lg-tour" href={base+'/tour/'+x.tourId} onClick={() => {
      try { sessionStorage.setItem('apt3d-tour-from', detail(x.id)) } catch { /* storage unavailable */ }
    }}>{t('360° аялал','360° tour')}</a>
  )
  const inquiry = <a className="lg-link" href={base+'/contact'}>{t('Борлуулалтын багтай холбогдох','Ask the sales team')} →</a>
  if (selected) {
    const { id, plan, available, cover } = selected
    const enlarge = t('Төлөвлөлт томруулах','Enlarge plan')
    return <div className="lg">
      <a className="lg-link" href={base+'/layouts'}>← {t('Төлөвлөлт рүү буцах','Back to layouts')}</a>
      <div className="lg-detail">
        <section>
          <h2>{title(id)}</h2><p>{facts(selected)}</p>
          <button className="lg-full" aria-label={enlarge} onClick={() => dialog.current?.showModal()}>
            <img src={plan} alt={title(id)}/><span>{enlarge} <ExpandIcon/></span>
          </button>
          <p className="lg-note">{t('Тавилга, байршил, чиглэл нь жишээ дүрслэл.', 'Furniture, position and orientation are illustrative.')}</p>
          <dialog ref={dialog} aria-label={title(id)}>
            <button onClick={() => dialog.current?.close()}>{t('Хаах','Close')} ×</button>
            <div><img src={plan} alt={title(id)}/></div>
          </dialog>
        </section>
        <section>
          <div className="lg-scene"><img src={cover} alt={title(id)}/>{tour(selected)}</div>
          <h2>{t('Тохирох '+available.length+' байр', available.length+' matching homes')}</h2>
          <p className="lg-note">{note}</p>
          {!available.length ? inquiry : <>
            <div className="lg-row lg-head"><span>{t('Байр','Building')}</span><span>{t('Давхар','Floor')}</span><span>{t('Тоот','Unit')}</span><span>{t('Жишээ үнэ','Sample price')}</span></div>
            {available.slice(0, expanded ? available.length : 4).map(({ b, u }) =>
              <a key={b.id+':'+u.id} className="lg-row" href={unitLink('',b.id,u.id)}>
                <span>{b.label}</span><span>{u.floor}</span><b>{u.id}</b><span>{formatMNT(u.price)}</span><span>3D →</span>
              </a>)}
            {available.length > 4 && <button className="lg-link" onClick={() => setExpanded(!expanded)}>
              {expanded ? t('Хураах','Show fewer') : t('Бүгдийг үзэх','Show all')+' ('+available.length+')'}
            </button>}
          </>}
        </section>
      </div>
    </div>
  }

  const visible = items.filter(x => filter === 'all' || (filter === 'saved' ? favorites.includes(x.id) : String(x.sample.roomCount) === filter))
  return <div className="lg">
    <div className="lg-tools">
      <p className="lg-note" role="status">{visible.length} {t('төлөвлөлт','layouts')}　/　{note}</p>
      <select aria-label={t('Шүүх','Filter')} value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">{t('Бүх төлөвлөлт','All layouts')}</option>
        {[...new Set(items.map(x => x.sample.roomCount))].sort().map(n => <option key={n} value={n}>{n} {t('өрөө','rooms')}</option>)}
        <option value="saved">{t('Хадгалсан','Saved layouts')} ({favorites.length})</option>
      </select>
    </div>
    {!visible.length && <p>{t('Тохирох төлөвлөлт алга.','No matching layouts.')} <button className="lg-link" onClick={() => setFilter('all')}>{t('Шүүлт арилгах','Clear filter')}</button></p>}
    <div className="lg-grid">
      {visible.map(x => {
        const { id, plan, cover, available } = x
        const saved = favorites.includes(id)
        return <article key={id}>
          <div className="lg-scene">
            <a href={detail(id)}><img src={cover} alt={title(id)}/></a>
            <button aria-pressed={saved} aria-label={t('Төлөвлөлт хадгалах ','Save layout ')+id} onClick={() => toggle(id)}><IconHeart size={21}/></button>
            <span>{t('Жишээ рендер','Illustrative render')}</span>{tour(x)}
          </div>
          <a className="lg-info" href={detail(id)}>
            <div className="lg-thumb"><img loading="lazy" src={plan} alt={title(id)}/><span><ExpandIcon/></span></div>
            <div><h2>{title(id)}</h2><p>{facts(x)}</p>
              <div className="lg-price">{t('Эхлэх үнэ (жишээ)','From · sample price')}
                <strong>{available.length ? formatMNT(available[0].u.price) : t('Лавлах','On request')}</strong>
              </div>
            </div>
            <span className="cl-action">{available.length ? t('Тохирох '+available.length+' байр үзэх','View '+available.length+' matching homes') : t('Төлөвлөлт үзэх','Explore layout')}</span>
          </a>
        </article>
      })}
    </div>
    <a className="lg-all" href={base+'/apartments'}>{t('Бүх орон сууцыг үзэх','Explore all apartments')} →</a>
  </div>
}
