import { useEffect, useRef } from 'react'
import { BUILDINGS, HAS_YARD, MULTI, siteToWorld } from '../data/building'
import { useName, useT } from '../i18n'
import { IconTree } from '../site/icons'
import { bridge } from '../scene/bridge'
import { useBuilding, useStore } from '../store'
import { renderedPlanFor, rememberTourFrom, tourHref } from '../scene/renderedPlan'

type Label = { key: string; pos: [number, number, number]; node: React.ReactNode }

/**
 * Labels for the 3D view (building numbers, apartment badges, room names), drawn as one DOM layer
 * over the canvas and moved every frame to follow their 3D positions.
 */
export function SceneLabels() {
  const t = useT()
  const nm = useName()
  const b = useBuilding()
  const view = useStore((s) => s.view)
  useStore((s) => s.dataVersion) // re-render when live statuses/prices arrive
  const yard = useStore((s) => s.yard)
  const floor = useStore((s) => s.floor)
  const unitId = useStore((s) => s.unitId)
  const roomsFilter = useStore((s) => s.roomsFilter)
  const hoverBuilding = useStore((s) => s.hoverBuilding)
  const hidden = useStore((s) => s.labelsHidden)
  const lang = useStore((s) => s.lang)
  const { goBuilding, setHoverBuilding, goUnit, goRoom } = useStore.getState()

  const labels: Label[] = []
  const unitOpen = view === 'unit' ? b.findUnit(unitId) : null
  const rp = renderedPlanFor(b, unitOpen)
  const tour = rp?.tour
  if (rp && tour && unitOpen) {
    // dots on the rendered plan: each opens the 360° tour in that room
    for (const sc of tour.scenes) {
      if (!sc.plan) continue
      const [px, py] = rp.at(sc.plan.x, sc.plan.y)
      const [x, z] = b.toWorld(px, py)
      labels.push({
        key: `t${sc.id}`,
        pos: [x, b.floorBaseY(unitOpen.floor) + 0.15, z],
        node: (
          <a className={`tour-dot${hidden ? ' bare' : ''}`} href={tourHref(tour, sc.id)} onClick={rememberTourFrom} aria-label={`360° · ${sc.name[lang]}`}>
            <i aria-hidden="true" />
            {!hidden && <span>{sc.name[lang]}</span>}
          </a>
        ),
      })
    }
  } else if (hidden) {
    // names hidden with the eye button
  } else if (view === 'site' && yard) {
    // standing in the courtyard: nothing in the way
  } else if (view === 'site' && MULTI) {
    if (HAS_YARD) {
      const [x, z] = siteToWorld(61, 43)
      labels.push({
        key: 'yard',
        pos: [x, 11, z],
        node: (
          <button className="site-badge yard-badge" onClick={() => useStore.getState().goYard()} aria-label={t('yardTitle')} title={t('yardTitle')}>
            <IconTree size={16} />
          </button>
        ),
      })
    }
    for (const x of BUILDINGS) {
      const free = x.units.filter((u) => u.status === 'available').length
      labels.push({
        key: `b${x.id}`,
        // on the wall where the roof carries the project's name, otherwise above the roof
        pos: [x.world.x, x.spec.sign ? x.height * 0.8 : x.height + 4, x.world.z],
        node: (
          <button
            className={`site-badge ${hoverBuilding === x.id ? 'hover' : ''}`}
            onClick={() => goBuilding(x.id)}
            onMouseEnter={() => setHoverBuilding(x.id)}
            onMouseLeave={() => setHoverBuilding(null)}
          >
            <b>{x.label}</b>
            <small>
              {x.spec.use === 'daycare' ? t('daycareBuilding') : x.spec.use === 'service' ? t('nForLease', { n: free }) : `${t('floorsN', { n: x.spec.floors })} · ${t('nAvailable', { n: free })}`}
            </small>
          </button>
        ),
      })
    }
  } else if (view === 'floor' && floor !== null) {
    const units = b.floors.find((f) => f.number === floor)?.units ?? []
    for (const u of units) {
      if (roomsFilter !== null && u.roomCount !== roomsFilter) continue
      const [x, z] = b.toWorld(u.cx, u.cy)
      labels.push({
        key: `u${u.id}`,
        pos: [x, b.floorBaseY(floor) + 2.2, z],
        node: (
          <button className={`unit-badge ${u.status}`} onClick={() => goUnit(u.id, u.floor)}>
            {u.lease ? u.slot : u.id}
            <small>{u.lease ? `${u.area} м²` : `${t('rooms', { n: u.roomCount })} · ${u.area} м²`}</small>
          </button>
        ),
      })
    }
  } else if (view === 'unit') {
    const u = b.findUnit(unitId)
    if (u)
      for (const r of u.rooms) {
        const [x, z] = b.toWorld(r.cx, r.cy)
        labels.push({
          key: `r${r.id}`,
          pos: [x, b.floorBaseY(u.floor) + 1.2, z],
          node: (
            <button className="room-label" onClick={() => goRoom(r.id)}>
              {nm(r.name)}
              <small>{r.area.toFixed(1)} м²</small>
            </button>
          ),
        })
      }
  }

  // follow the camera every frame
  const refs = useRef(new Map<string, HTMLDivElement>())
  const posRef = useRef(new Map<string, [number, number, number]>())
  posRef.current = new Map(labels.map((l) => [l.key, l.pos]))
  useEffect(() => {
    // project a world point with the camera's matrices (column-major), without importing three.js here
    const project = (x: number, y: number, z: number) => {
      const cam = bridge.camera!
      const m = cam.matrixWorldInverse.elements
      const vx = m[0] * x + m[4] * y + m[8] * z + m[12]
      const vy = m[1] * x + m[5] * y + m[9] * z + m[13]
      const vz = m[2] * x + m[6] * y + m[10] * z + m[14]
      const vw = m[3] * x + m[7] * y + m[11] * z + m[15]
      const p = cam.projectionMatrix.elements
      const cx = p[0] * vx + p[4] * vy + p[8] * vz + p[12] * vw
      const cy = p[1] * vx + p[5] * vy + p[9] * vz + p[13] * vw
      const cz = p[2] * vx + p[6] * vy + p[10] * vz + p[14] * vw
      const cw = p[3] * vx + p[7] * vy + p[11] * vz + p[15] * vw
      return { x: cx / cw, y: cy / cw, z: cz / cw, behind: cw <= 0 }
    }
    let raf = 0
    const tick = () => {
      const cam = bridge.camera
      if (cam) {
        for (const [key, el] of refs.current) {
          const p = posRef.current.get(key)
          if (!p) continue
          const v = project(p[0], p[1], p[2])
          const visible = !v.behind && v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2
          const show = visible ? '' : 'none'
          if (el.style.display !== show) el.style.display = show
          if (visible) {
            const x = ((v.x + 1) / 2) * bridge.width
            const y = ((1 - v.y) / 2) * bridge.height
            // touch the page only when a label really moved
            const to = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
            if (el.dataset.at !== to) {
              el.dataset.at = to
              el.style.transform = to
              el.style.zIndex = String(Math.round((1 - v.z) * 1000))
            }
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="scene-labels">
      {labels.map((l) => (
        <div
          key={l.key}
          className="scene-label"
          style={{ display: 'none' }}
          ref={(el) => {
            if (el) refs.current.set(l.key, el)
            else refs.current.delete(l.key)
          }}
        >
          {l.node}
        </div>
      ))}
    </div>
  )
}
