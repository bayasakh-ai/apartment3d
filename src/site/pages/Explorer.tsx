import { useLayoutEffect, useRef } from 'react'
import { BUILDINGS, forSale, formatMNT, type Unit } from '../../data/building'
import { useT } from '../../i18n'
import { floorLink, unitLink, VIEWER } from '../../route'
import { rememberTourFrom, renderedPlanFor, tourHref } from '../../scene/renderedPlan'
import { useStore } from '../../store'
import { PlanSvg } from '../../ui/PlanSvg'
import { SiteSpin } from '../SiteSpin'
import { IconMenu } from '../icons'
import './cinematic.css'
import './explorer.css'

const home = '#/p/sample'
export const EXPLORE = home + '/explore'
const available = (u: Unit) => u.status === 'available'
type Props = { path?: string; failed?: boolean; retry?: () => void }

export function Explorer({ path = '', failed, retry }: Props) {
  const lang = useStore(s => s.lang)
  const t = useT()
  const tr = (mn: string, en: string) => lang === 'mn' ? mn : en
  useStore(s => s.dataVersion)
  const current = useStore(s => s.buildingId)
  const activeFloor = useStore(s => s.floor)
  const activeUnit = useStore(s => s.unitId)
  const [,bid,level,id,detail] = path.split('/')
  const buildings = BUILDINGS.filter(b => b.units.some(forSale))
  const b = buildings.find(b => b.id === (failed ? current : bid)) ?? buildings[0]
  const floors = b.floors.filter(f => f.units.some(forSale))
  const requested = floors.find(f => f.number === (failed ? activeFloor : Number(level?.replace(/^p/, ''))))
  const floor = requested ?? floors.find(f => f.number===9) ?? floors[0]
  const units = floor.units.filter(forSale)
  const target = units.find(u => u.id === (failed ? activeUnit : id))
  const unit = target ?? units.find(available) ?? units[0]
  const step = failed ? (target ? 3 : requested ? 2 : 0) : !bid || level==='site' ? 0 : !requested || level?.startsWith('p') ? 1 : target && detail==='plan' ? 3 : 2
  const building = EXPLORE+'/'+b.id
  const floorPath = building+'/'+floor.number
  const select = (u:Unit) => floorPath+'/'+u.id
  const links = [building+'/site', building+'/p'+floor.number, select(unit), select(unit)+'/plan']
  const previous = step ? links[step-1] : home
  const count = b.units.filter(forSale).filter(available).length
  const plan = renderedPlanFor(b,unit)
  const tour = plan?.tour
  const roomText = unit.roomCount + tr(' өрөө', unit.roomCount===1?' room':' rooms')
  const panel = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    panel.current?.scrollTo(0,0)
    main.current?.scrollTo(0,0)
  }, [step])
  const label = t('buildingN',{n:b.label})
  const floorName = t('floorN',{n:floor.number})
  const unitName = t('unitN',{n:unit.id})
  const demo = tr('Үнэ, сул эсэх нь жишээ.', 'Prices and availability are examples.')
  const floorMap = <PlanSvg b={b} floorUnits={units} lang={lang} interactive={{selected:unit.id,href:select}}/>
  return <main ref={main} className={'cl ex ex-'+step+(failed?' ex-failed':'')} lang={lang}>
    <header>
      <a className="cl-mark" href={home}><svg width="23" height="36" aria-hidden="true"><path stroke="currentColor" strokeWidth="3.5" d="M2 36V15M8 36V7M14 36V1M20 36V13"/></svg>Delgerekh</a>
      <nav>
        <a href={home}>{tr('Хотхон','Overview')}</a>
        <a href={home+'/layouts'}>{tr('Төлөвлөлт','Layouts')}</a>
        <a href={home+'/apartments'}>{tr('Орон сууц','Apartments')}</a>
        <a href={home+'/contact'}>{tr('Холбогдох','Contact')}</a>
      </nav>
      <button className="cl-lang" onClick={() => useStore.getState().setLang(lang==='mn'?'en':'mn')}>{lang.toUpperCase()}<span> / {lang==='mn'?'EN':'MN'}</span></button>
      <button aria-label={t('navMenu')} onClick={() => useStore.getState().setMenuOpen(true)}><IconMenu size={23}/></button>
    </header>
    <div className="ex-stage">
      <a className="ex-back" href={previous}>←　{step?t('back'):tr('Хотхон','Overview')}</a>
      {step<2 ? <SiteSpin selection={{base:EXPLORE,building:b,floor:step===1?floor.number:undefined}}/> :
        step===2 ? <div className="ex-map">{floorMap}
          <div className="ex-key">
            <span>{tr('Сонгосон','Selected')}</span><span>{t('available')}</span>
            <span>{t('sold')}</span>{units.some(u=>u.status==='reserved') && <span>{t('reserved')}</span>}
          </div>
        </div> : <div className="ex-map">
          {tour?.plan ? <img alt={unitName} src={tour.plan} style={{transform:'scale('+(plan?.flipX?-1:1)+','+(plan?.flipY?-1:1)+')'}}/> :
            <PlanSvg b={b} highlight={unit} lang={lang}/>}
          <p>{tour?.plan ? tr('Тавилгатай жишээ төлөвлөлт','Illustrative furnished layout') : floorName+' · '+unitName}</p>
        </div>}
    </div>
    <aside ref={panel}>
      <div className="ex-steps">{[tr('Байр','Building'),tr('Давхар','Floor'),tr('Тоот','Unit')].map((text,i)=>
        <a key={i} aria-current={i===Math.min(2,step)?'step':undefined} href={links[i]}>0{i+1}　{text}</a>)}</div>
      {failed && <div className="ex-error" role="status">{tr('3D ачаалагдсангүй. 2D горим идэвхтэй.','3D could not load. Showing the 2D view.')}<button onClick={retry}>{tr('3D дахин ачаалах','Retry 3D')}</button></div>}
      {step===0 && <>
        <h2>{tr('Байр сонгох','Choose a building')}</h2>
        <div className="ex-buildings">{buildings.map(other=>
          <a key={other.id} href={EXPLORE+'/'+other.id+'/site'} aria-current={b===other?'true':undefined}>{String(other.label).padStart(2,'0')}</a>)}</div>
        <b>{label} · {b.spec.floors} {tr('давхар','floors')} · {b.units.filter(forSale).length} {tr('айл','homes')}</b>
        <p>{tr('Жишээ мэдээлэл · Сул ','Sample availability · ')}{count}</p>
        <figure><img src="/img/renders/f-living.jpg" alt=""/><figcaption>{tr('F төрөл / Жишээ интерьер','Type F / Illustrative interior')}</figcaption></figure>
      </>}
      {step===1 && <>
        <h2>{label}</h2><p>{tr('Орон сууцны давхар сонгох','Choose a residential floor')}</p>
        <div className="ex-floors">
          {Array.from({length:Math.ceil(b.spec.floors/5)*5},(_,i)=>{
            const n=(Math.ceil(b.spec.floors/5)-1-Math.floor(i/5))*5+i%5+1
            return floors.some(f=>f.number===n) ? <a key={n} aria-label={t('floorN',{n})} aria-current={floor.number===n?'true':undefined} href={building+'/p'+n}>{n}</a> : <span key={n}>—</span>
          })}
        </div>
        <p>{tr('Жишээ мэдээлэл · Сул ','Sample availability · ')}{units.filter(available).length} / {units.length} · {floorName}</p>
      </>}
      {step>=2 && <>
        <small>{label}　/　{floorName}　·　{units.filter(available).length}/{units.length} {tr('сул','available')}</small>
        <h2>{unitName}</h2><b>{roomText} · {unit.area.toFixed(2)} {tr('м²','m²')} · {unit.status==='available' ? tr('Сул','Available') : t(unit.status)}</b>
        {step===2 && <div className="ex-units">{units.map(u=><a key={u.id} href={select(u)} aria-current={u===unit?'true':undefined} aria-label={u.id+' '+t(u.status)}>{u.id}</a>)}</div>}
        {tour?.cover && <figure><img src={tour.cover} alt=""/><figcaption>{unit.slot} / {tr('Жишээ интерьер','Illustrative interior')}</figcaption></figure>}
        <div className="ex-price">{tr('Жишээ үнэ','Sample price')}<strong>{available(unit)?(lang==='mn' ? formatMNT(unit.price) : (unit.price/1e6).toFixed(1)+'M ₮'):'—'}</strong></div>
        <p>{demo}</p>
        {step===3 && tour && <a className="ex-tour" href={tourHref(tour)} onClick={rememberTourFrom}>{tr('360° жишээ аялал','360° example tour')} →</a>}
      </>}
      <a className="cl-action" href={failed ? (step===3 ? select(unit) : home+'/apartments') : step===3 ? unitLink('',b.id,unit.id) : links[step+1]}>
        {failed ? (step===3?tr('Давхар руу буцах','Back to floor'):tr('Орон сууц сонгох','Choose an apartment')) :
          [tr('Давхар сонгох','Choose a floor'),floorName+' · '+tr('План үзэх','View plan'),unitName+' · '+tr('План үзэх','View plan'),tr('3D харагдац нээх','Open in 3D')][step]}
      </a>
      {!failed && step<3 && <a className="ex-extra" href={step===0 ? VIEWER : floorLink('', b.id, floor.number)}>
        {step===0 ? tr('Чөлөөт 3D горим','Free 3D view') : tr('Давхрыг 3D-ээр үзэх','View floor in 3D')} →
      </a>}
    </aside>
  </main>
}
