import { useState } from 'react'
import { BUILDINGS, COMPLEX, MULTI, PUBLISHED, SCOPE, SOURCE, STATUS_COLOR, formatMNT, hasImported, rectDims, switchBuilding, type Unit, type UnitStatus } from '../data/building'
import { sendLead } from '../data/live'
import { useName, useT } from '../i18n'
import { FACADE_COLORS, FACADE_STYLES } from '../plan/facadeOptions'
import { IconHeart } from '../site/icons'
import { DEFAULT_PROJECT } from '../content/site'
import { tourForSlot } from '../content/tours'
import { renderedPlanFor } from '../scene/renderedPlan'
import { Finishes } from './Finishes'
import { Mortgage } from './Mortgage'
import { savedKey, useBuilding, useStore } from '../store'

function StatusBadge({ s, lease }: { s: UnitStatus; lease?: boolean }) {
  const t = useT()
  return (
    <span className="badge" style={{ background: STATUS_COLOR[s] }}>
      {lease ? (s === 'available' ? t('forLease') : s === 'sold' ? t('leased') : t('reserved')) : t(s)}
    </span>
  )
}

/** Title of a building: residential blocks are numbered, the low-rise ones have names. */
export function useBuildingTitle() {
  const t = useT()
  return (b: { label: string; spec: { use?: string } }) =>
    b.spec.use === 'service' ? t('serviceBuilding') : b.spec.use === 'daycare' ? t('daycareBuilding') : t('buildingN', { n: b.label })
}
const unitTitle = (t: ReturnType<typeof useT>, u: Unit) => (u.lease ? t('leaseUnitN', { n: u.slot }) : t('unitN', { n: u.id }))

function RoomsFilter() {
  const t = useT()
  const roomsFilter = useStore((s) => s.roomsFilter)
  const setRoomsFilter = useStore((s) => s.setRoomsFilter)
  const b = useBuilding()
  const opts: (number | null)[] = [null, ...b.roomCounts]
  if (b.roomCounts.length < 2) return null
  return (
    <div className="chips">
      {opts.map((o) => (
        <button key={String(o)} className={roomsFilter === o ? 'chip on' : 'chip'} onClick={() => setRoomsFilter(o)}>
          {o === null ? t('all') : t('rooms', { n: o })}
        </button>
      ))}
    </div>
  )
}

function SitePanel() {
  const t = useT()
  const title = useBuildingTitle()
  const hover = useStore((s) => s.hoverBuilding)
  const { goBuilding, setHoverBuilding } = useStore.getState()
  return (
    <>
      <p className="kicker">{COMPLEX.name}</p>
      <h2>{t('chooseBuilding')}</h2>
      <ul className="list">
        {BUILDINGS.map((b) => {
          const free = b.units.filter((u) => u.status === 'available').length
          const use = b.spec.use
          return (
            <li key={b.id}>
              <button
                className={hover === b.id ? 'row hover' : 'row'}
                onMouseEnter={() => setHoverBuilding(b.id)}
                onMouseLeave={() => setHoverBuilding(null)}
                onClick={() => goBuilding(b.id)}
              >
                <b>{title(b)}</b>
                <span className="muted">
                  {t('floorsN', { n: b.spec.floors })}
                  {use === 'daycare' ? '' : ` · ${use === 'service' ? t('nForLease', { n: free }) : t('unitsCount', { n: b.units.length })}`}
                </span>
                {use !== 'daycare' && (
                  <span className={free ? 'badge' : 'badge none'} style={{ background: free ? STATUS_COLOR.available : '#555' }}>
                    {use === 'service' ? t('forLease') : t('nAvailable', { n: free })}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {COMPLEX.courtyard && <p className="muted small-note">7 · {t('courtyard')}</p>}
      <FacadePicker />
      <BuildingSource />
    </>
  )
}

function BuildingPanel() {
  const t = useT()
  const roomsFilter = useStore((s) => s.roomsFilter)
  const hoverFloor = useStore((s) => s.hoverFloor)
  const { goFloor, setHoverFloor } = useStore.getState()
  const b = useBuilding()
  const floors = b.floors.filter((f) => f.units.length > 0).reverse()
  const match = (u: Unit) => roomsFilter === null || u.roomCount === roomsFilter
  const title = useBuildingTitle()
  const nm = useName()

  if (b.spec.use === 'daycare') {
    const rooms = b.plan.rooms.filter((r) => r.kind !== 'corridor')
    return (
      <>
        <p className="kicker">{COMPLEX.name}</p>
        <h2>{title(b)}</h2>
        <p className="muted">{t('floorsN', { n: b.spec.floors })}</p>
        <p>{t('daycareInfo')}</p>
        <h3>{t('roomsIn')}</h3>
        <ul className="list">
          {rooms.map((r) => (
            <li key={r.id}>
              <div className="row">
                <b>{nm(r.name)}</b>
                <span className="muted">{r.area.toFixed(1)} м²</span>
              </div>
            </li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <>
      {MULTI && <p className="kicker">{title(b)}</p>}
      <h2>{t('chooseFloor')}</h2>
      {floors.every((f) => !f.units.length) && <p className="muted">{t('noUnitsModel')}</p>}
      {b.spec.use === 'service' && <p className="muted">{t('leaseHint')}</p>}
      <RoomsFilter />
      <ul className="list">
        {floors.map((f) => {
          const free = f.units.filter((u) => u.status === 'available' && match(u)).length
          return (
            <li key={f.number}>
              <button
                className={hoverFloor === f.number ? 'row hover' : 'row'}
                onMouseEnter={() => setHoverFloor(f.number)}
                onMouseLeave={() => setHoverFloor(null)}
                onClick={() => goFloor(f.number)}
              >
                <b>{t('floorN', { n: f.number })}</b>
                <span className={free ? 'muted' : 'muted none'}>{free ? (b.spec.use === 'service' ? t('nForLease', { n: free }) : t('nAvailable', { n: free })) : t('noneAvailable')}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <FacadePicker />
      <BuildingSource />
    </>
  )
}

function FacadePicker() {
  const t = useT()
  const style = useStore((s) => s.facadeStyle)
  const color = useStore((s) => s.facadeColor)
  const setFacade = useStore((s) => s.setFacade)
  const balconies = useStore((s) => s.balconies)
  const setBalconies = useStore((s) => s.setBalconies)
  return (
    <div className="source">
      <h3>{t('facade')}</h3>
      <div className="chips">
        {FACADE_STYLES.map((st) => (
          <button key={st} className={style === st ? 'chip on' : 'chip'} onClick={() => setFacade(st, FACADE_COLORS[st].includes(color) ? color : FACADE_COLORS[st][0])}>
            {t(st)}
          </button>
        ))}
      </div>
      <div className="swatches">
        {FACADE_COLORS[style].map((c) => (
          <button key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setFacade(style, c)} aria-label={c} />
        ))}
      </div>
      <label className="toggle">
        <input type="checkbox" checked={balconies} onChange={(e) => setBalconies(e.target.checked)} />
        {t('balconies')}
      </label>
    </div>
  )
}

function BuildingSource() {
  const t = useT()
  return (
    <div className="source">
      <h3>{t('building')}</h3>
      <div className="chips">
        {PUBLISHED && (
          <button className={SOURCE === 'published' ? 'chip on' : 'chip'} onClick={() => SOURCE !== 'published' && switchBuilding('published')}>
            {PUBLISHED.name}
          </button>
        )}
        <button className={SOURCE === 'sample' ? 'chip on' : 'chip'} onClick={() => SOURCE !== 'sample' && switchBuilding('sample')}>
          {t('sample')}
        </button>
        {hasImported() && (
          <button className={SOURCE === 'imported' ? 'chip on' : 'chip'} onClick={() => SOURCE !== 'imported' && switchBuilding('imported')}>
            {t('myImport')}
            {SOURCE === 'imported' ? `: ${COMPLEX.name}` : ''}
          </button>
        )}
      </div>
      <a className="link" href="#/import">
        {t('importPlan')}
      </a>
      <br />
      <a className="link" href="#/qr">
        {t('qrLink')}
      </a>
    </div>
  )
}

function FloorPanel() {
  const t = useT()
  const floor = useStore((s) => s.floor)!
  const roomsFilter = useStore((s) => s.roomsFilter)
  const { goUnit, setHoverUnit } = useStore.getState()
  const b = useBuilding()
  const units = b.floors.find((f) => f.number === floor)?.units ?? []
  return (
    <>
      <h2>{t('floorN', { n: floor })}</h2>
      <RoomsFilter />
      <ul className="list">
        {units
          .filter((u) => roomsFilter === null || u.roomCount === roomsFilter)
          .map((u) => (
            <li key={u.id}>
              <button className="row" onMouseEnter={() => setHoverUnit(u.id)} onMouseLeave={() => setHoverUnit(null)} onClick={() => goUnit(u.id, u.floor)}>
                <b>{u.lease ? u.slot : u.id}</b>
                <span>{u.lease ? `${u.area} м²` : `${t('rooms', { n: u.roomCount })} · ${u.area} м²`}</span>
                <span className="muted">{u.lease ? '' : formatMNT(u.price)}</span>
                <StatusBadge s={u.status} lease={u.lease} />
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}

function BookViewing({ unit }: { unit: Unit }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'invalid' | 'rate' | 'offline'>('idle')
  if (unit.status === 'sold') return <p className="muted">{unit.lease ? t('leased') : t('soldOut')}</p>
  if (state === 'sent') return <p className="ok">{t('sent', { n: unit.lease ? unit.slot : unit.id })}</p>
  if (!open)
    return (
      <button className="primary" onClick={() => setOpen(true)}>
        {unit.lease ? t('leaseEnquiry') : t('bookViewing')}
      </button>
    )
  const err = state === 'invalid' ? t('errInvalid') : state === 'rate' ? t('errRate') : state === 'offline' ? t('errOffline') : null
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        setState('sending')
        const res = await sendLead({
          name: String(f.get('name') ?? ''),
          phone: String(f.get('phone') ?? ''),
          message: String(f.get('message') ?? ''),
          website: String(f.get('website') ?? ''),
          building: SCOPE + unit.buildingId,
          unit: unit.id,
          topic: unit.lease ? 'lease' : 'unit',
        })
        setState(res ?? 'sent')
      }}
    >
      <input name="name" required maxLength={80} placeholder={t('name')} autoComplete="name" />
      <input name="phone" required maxLength={30} placeholder={t('phone')} inputMode="tel" autoComplete="tel" pattern="[+0-9][0-9 \-]{5,}" />
      <textarea name="message" maxLength={600} rows={2} placeholder={t('messageOpt')} />
      {/* hidden from people; bots fill it in */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {err && <p className="err">{err}</p>}
      <button className="primary" type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? t('sending') : t('send')}
      </button>
    </form>
  )
}

/** "360° photo tour" for apartment types that have a model house. */
function TourCta({ slot }: { slot: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const tour = tourForSlot(DEFAULT_PROJECT.slug, slot)
  if (!tour) return null
  return (
    <a
      className="tour-cta"
      href={`#/p/${DEFAULT_PROJECT.slug}/tour/${tour.id}`}
      onClick={() => {
        try {
          sessionStorage.setItem('apt3d-tour-from', window.location.hash)
        } catch {
          /* ignore */
        }
      }}
    >
      <img src={tour.cover ?? tour.scenes[0].image} alt="" />
      <span>
        <b>{t('tourOpen')}</b>
        <small>{tour.name[lang]}</small>
      </span>
      <span className="arrow">→</span>
    </a>
  )
}

function SaveHeart({ buildingId, unitId }: { buildingId: string; unitId: string }) {
  const t = useT()
  const on = useStore((s) => s.saved.includes(savedKey(buildingId, unitId)))
  const toggle = useStore((s) => s.toggleSaved)
  return (
    <button className={`round-btn heart${on ? ' on' : ''}`} onClick={() => toggle(buildingId, unitId)} aria-pressed={on} aria-label={on ? t('unsaveUnit') : t('saveUnit')} title={on ? t('unsaveUnit') : t('saveUnit')}>
      <IconHeart size={18} />
    </button>
  )
}

function UnitPanel() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const title = useBuildingTitle()
  const nm = useName()
  const b = useBuilding()
  const unit = b.findUnit(useStore((s) => s.unitId))
  const { goRoom } = useStore.getState()
  if (!unit) return null
  return (
    <>
      {MULTI && <p className="kicker">{title(b)}</p>}
      <div className="title-row">
        <h2>{unitTitle(t, unit)}</h2>
        <StatusBadge s={unit.status} lease={unit.lease} />
        <SaveHeart buildingId={b.id} unitId={unit.id} />
      </div>
      <p className="muted">
        {unit.lease ? t('floorLower', { n: unit.floor }) : `${t('rooms', { n: unit.roomCount })} · ${nm(unit.name)} · ${t('floorLower', { n: unit.floor })}`}
      </p>
      {unit.lease ? (
        <>
          <div className="facts">
            <div>
              <span>{t('area')}</span>
              <b>{unit.area} м²</b>
            </div>
            <div>
              <span>{t('monthlyRent')}</span>
              <b>{t('rentNegotiable')}</b>
            </div>
            <div>
              <span>{t('floorWord')}</span>
              <b>{unit.floor}</b>
            </div>
          </div>
          <p className="muted">{t('leaseHint')}</p>
        </>
      ) : (
        <div className="facts">
          <div>
            <span>{t('area')}</span>
            <b>{unit.area} м²</b>
          </div>
          <div>
            <span>{t('price')}{DEFAULT_PROJECT.sampleData ? ` (${t('sample').toLowerCase()})` : ''}</span>
            <b>{formatMNT(unit.price)}</b>
          </div>
          <div>
            <span>{t('perM2')}</span>
            <b>{formatMNT(unit.pricePerM2)}</b>
          </div>
        </div>
      )}
      {!unit.lease && unit.status === 'available' && (
        <a className="reserve-cta" href={`#/p/${DEFAULT_PROJECT.slug}/reserve/${encodeURIComponent(b.id)}/${encodeURIComponent(unit.id)}`}>
          <b>{lang === 'mn' ? 'Онлайн захиалах' : 'Reserve online'}</b>
          <small>{lang === 'mn' ? 'Туршилт: төлбөр авахгүй' : 'Test version: no payment'}</small>
        </a>
      )}
      <TourCta slot={unit.slot} />
      {renderedPlanFor(b, unit)?.tour && <p className="dots-hint">{t('tourDotsHint')}</p>}
      {!unit.lease && <Finishes />}
      {!unit.lease && unit.status !== 'sold' && (
        <details className="mg-box">
          <summary>{t('mortgage')}</summary>
          <Mortgage key={unit.id} price={unit.price} compact />
        </details>
      )}
      <h3>{t('roomsTap')}</h3>
      <ul className="list">
        {unit.rooms.map((r) => (
          <li key={r.id}>
            <button className="row" onClick={() => goRoom(r.id)}>
              <b>{nm(r.name)}</b>
              <span className="muted">{r.area.toFixed(1)} м²</span>
            </button>
          </li>
        ))}
      </ul>
      <BookViewing unit={unit} />
    </>
  )
}

function RoomPanel() {
  const t = useT()
  const nm = useName()
  const b = useBuilding()
  const unit = b.findUnit(useStore((s) => s.unitId))
  const roomId = useStore((s) => s.roomId)
  const { goRoom } = useStore.getState()
  const room = unit?.rooms.find((r) => r.id === roomId)
  if (!unit || !room) return null
  return (
    <>
      <h2>{nm(room.name)}</h2>
      <p className="muted">
        {unitTitle(t, unit)} · {room.rects.length === 1 ? `${rectDims(room.rects[0])} · ` : ''}
        {room.area.toFixed(1)} м²
      </p>
      <p className="hint">{t('lookAround')}</p>
      <div className="chips">
        {unit.rooms
          .filter((r) => r.id !== room.id)
          .map((r) => (
            <button key={r.id} className="chip" onClick={() => goRoom(r.id)}>
              {nm(r.name)}
            </button>
          ))}
      </div>
      {!unit.lease && <Finishes open />}
    </>
  )
}

function PlanSwitch() {
  const b = useBuilding()
  const floor = useStore(s => s.floor)
  const id = useStore(s => s.unitId)
  const mn = useStore(s => s.lang) === 'mn'
  const unit = b.findUnit(id)
  const root = '#/p/sample/explore'
  if (DEFAULT_PROJECT.slug !== 'sample' || !DEFAULT_PROJECT.sampleData ||
      new URLSearchParams(location.search).get('design') === 'classic') return null
  if (b.spec.use && b.spec.use !== 'residential' && floor !== null) return null
  const building = root + '/' + b.id
  const href = floor === null ? building : building + '/' + floor + (unit ? '/' + unit.id + '/plan' : '')
  const text = unit ? (mn ? 'Төлөвлөлт үзэх' : 'View plan') : (mn ? 'Давхрын план' : 'Floor plan')
  return <a className="cl-plan-switch" href={href}>{text} →</a>
}

export function Panel() {
  const view = useStore((s) => s.view)
  useStore((s) => s.dataVersion) // re-render when live statuses/prices arrive
  return (
    <aside className="panel">
      {(view === 'floor' || view === 'unit') && <PlanSwitch />}
      {view === 'site' && <SitePanel />}
      {view === 'building' && <BuildingPanel />}
      {view === 'floor' && <FloorPanel />}
      {view === 'unit' && <UnitPanel />}
      {view === 'room' && <RoomPanel />}
    </aside>
  )
}
