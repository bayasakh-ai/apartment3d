import { useState } from 'react'
import { FLOORS, PUBLISHED, ROOM_COUNTS, SOURCE, SPEC, STATUS_COLOR, findUnit, formatMNT, hasImported, rectDims, switchBuilding, type Unit, type UnitStatus } from '../data/building'
import { useStore } from '../store'

const STATUS_LABEL: Record<UnitStatus, string> = { available: 'Available', reserved: 'Reserved', sold: 'Sold' }

function StatusBadge({ s }: { s: UnitStatus }) {
  return (
    <span className="badge" style={{ background: STATUS_COLOR[s] }}>
      {STATUS_LABEL[s]}
    </span>
  )
}

function RoomsFilter() {
  const roomsFilter = useStore((s) => s.roomsFilter)
  const setRoomsFilter = useStore((s) => s.setRoomsFilter)
  const opts: (number | null)[] = [null, ...ROOM_COUNTS]
  return (
    <div className="chips">
      {opts.map((o) => (
        <button key={String(o)} className={roomsFilter === o ? 'chip on' : 'chip'} onClick={() => setRoomsFilter(o)}>
          {o === null ? 'All' : `${o} өрөө`}
        </button>
      ))}
    </div>
  )
}

function BuildingPanel() {
  const roomsFilter = useStore((s) => s.roomsFilter)
  const hoverFloor = useStore((s) => s.hoverFloor)
  const { goFloor, setHoverFloor } = useStore.getState()
  const floors = FLOORS.filter((f) => f.units.length > 0).reverse()
  const match = (u: Unit) => roomsFilter === null || u.roomCount === roomsFilter

  return (
    <>
      <h2>Choose a floor</h2>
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
                <b>Floor {f.number}</b>
                <span className={free ? 'muted' : 'muted none'}>{free ? `${free} available` : 'none available'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <BuildingSource />
    </>
  )
}

function BuildingSource() {
  return (
    <div className="source">
      <h3>Building</h3>
      <div className="chips">
        {PUBLISHED && (
          <button className={SOURCE === 'published' ? 'chip on' : 'chip'} onClick={() => SOURCE !== 'published' && switchBuilding('published')}>
            {PUBLISHED.name}
          </button>
        )}
        <button className={SOURCE === 'sample' ? 'chip on' : 'chip'} onClick={() => SOURCE !== 'sample' && switchBuilding('sample')}>
          Sample
        </button>
        {hasImported() && (
          <button className={SOURCE === 'imported' ? 'chip on' : 'chip'} onClick={() => SOURCE !== 'imported' && switchBuilding('imported')}>
            My import{SOURCE === 'imported' ? `: ${SPEC.name}` : ''}
          </button>
        )}
      </div>
      <a className="link" href="#/import">
        Import a floor plan →
      </a>
    </div>
  )
}

function FloorPanel() {
  const floor = useStore((s) => s.floor)!
  const roomsFilter = useStore((s) => s.roomsFilter)
  const { goUnit, setHoverUnit } = useStore.getState()
  const units = FLOORS.find((f) => f.number === floor)?.units ?? []
  return (
    <>
      <h2>Floor {floor}</h2>
      <RoomsFilter />
      <ul className="list">
        {units
          .filter((u) => roomsFilter === null || u.roomCount === roomsFilter)
          .map((u) => (
            <li key={u.id}>
              <button className="row" onMouseEnter={() => setHoverUnit(u.id)} onMouseLeave={() => setHoverUnit(null)} onClick={() => goUnit(u.id, u.floor)}>
                <b>{u.id}</b>
                <span>
                  {u.roomCount} өрөө · {u.area} м²
                </span>
                <span className="muted">{formatMNT(u.price)}</span>
                <StatusBadge s={u.status} />
              </button>
            </li>
          ))}
      </ul>
    </>
  )
}

function BookViewing({ unit }: { unit: Unit }) {
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  if (unit.status === 'sold') return <p className="muted">This unit is sold.</p>
  if (sent) return <p className="ok">Request sent for unit {unit.id}. The sales team will call you. (demo, nothing is sent yet)</p>
  if (!open)
    return (
      <button className="primary" onClick={() => setOpen(true)}>
        Book a viewing
      </button>
    )
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        setSent(true)
      }}
    >
      <input required placeholder="Name" />
      <input required placeholder="Phone" inputMode="tel" />
      <button className="primary" type="submit">
        Send request
      </button>
    </form>
  )
}

function UnitPanel() {
  const unit = findUnit(useStore((s) => s.unitId))
  const { goRoom } = useStore.getState()
  if (!unit) return null
  return (
    <>
      <div className="title-row">
        <h2>Unit {unit.id}</h2>
        <StatusBadge s={unit.status} />
      </div>
      <p className="muted">
        {unit.roomCount} өрөө · {unit.name} · floor {unit.floor}
      </p>
      <div className="facts">
        <div>
          <span>Area</span>
          <b>{unit.area} м²</b>
        </div>
        <div>
          <span>Price</span>
          <b>{formatMNT(unit.price)}</b>
        </div>
        <div>
          <span>Per м²</span>
          <b>{formatMNT(unit.pricePerM2)}</b>
        </div>
      </div>
      <h3>Rooms · tap to step inside</h3>
      <ul className="list">
        {unit.rooms.map((r) => (
          <li key={r.id}>
            <button className="row" onClick={() => goRoom(r.id)}>
              <b>{r.name}</b>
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
  const unit = findUnit(useStore((s) => s.unitId))
  const roomId = useStore((s) => s.roomId)
  const { goRoom } = useStore.getState()
  const room = unit?.rooms.find((r) => r.id === roomId)
  if (!unit || !room) return null
  return (
    <>
      <h2>{room.name}</h2>
      <p className="muted">
        Unit {unit.id} · {room.rects.length === 1 ? `${rectDims(room.rects[0])} · ` : ''}
        {room.area.toFixed(1)} м²
      </p>
      <p className="hint">Drag to look around. Move the time slider to see the sunlight.</p>
      <div className="chips">
        {unit.rooms
          .filter((r) => r.id !== room.id)
          .map((r) => (
            <button key={r.id} className="chip" onClick={() => goRoom(r.id)}>
              {r.name}
            </button>
          ))}
      </div>
    </>
  )
}

export function Panel() {
  const view = useStore((s) => s.view)
  return (
    <aside className="panel">
      {view === 'building' && <BuildingPanel />}
      {view === 'floor' && <FloorPanel />}
      {view === 'unit' && <UnitPanel />}
      {view === 'room' && <RoomPanel />}
    </aside>
  )
}
