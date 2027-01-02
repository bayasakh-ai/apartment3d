// Drag-to-rotate picture of the whole хотхон: Blender frames from a camera circling the site
// (tools/render/city.py). Labels and tap areas are projected with the same camera, so they sit on the
// buildings in every frame, and new or more frames only need FRAMES changed.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { BUILDINGS, type BuildingData } from '../data/building'
import { useT } from '../i18n'
import { VIEWER } from '../route'
import { useStore } from '../store'
import { useL } from './useL'

const t2 = (mn: string, en: string) => ({ mn, en })
const TX = {
  drag: t2('Чирж эргүүлэх', 'Drag to rotate'),
  left: t2('Зүүн тийш эргүүлэх', 'Rotate left'),
  right: t2('Баруун тийш эргүүлэх', 'Rotate right'),
  view: t2('Хотхоны бодит харагдац, чирж эргүүлнэ', 'Realistic view of the complex; drag to rotate'),
  free: t2('{n} сул айл', '{n} available'),
  service: t2('Үйлчилгээ', 'Shops'),
  daycare: t2('Цэцэрлэг', 'Daycare'),
  note: t2('Компьютерийн рендер. Эргэн тойрны хороолол жишээ бөгөөд бодит зураглал биш.', 'Computer render. The surrounding neighbourhood is illustrative, not a survey.'),
}
const SIDES = [t2('Урдаас', 'From the south'), t2('Зүүнээс', 'From the east'), t2('Хойноос', 'From the north'), t2('Баруунаас', 'From the west')]

/** the render camera, as in city.py (metres, degrees) */
const CAM = { radius: 232, height: 92, target: 32, start: -65, lens: 31, sensor: 36, aspect: 16 / 9 }
const FRAMES = 12
const url = (i: number, small: boolean) => `/img/spin/${small ? 's' : 'l'}-${String(i).padStart(2, '0')}.jpg`
const mod = (i: number) => ((i % FRAMES) + FRAMES) % FRAMES

type P2 = { x: number; y: number; d: number }

/** world point (x east, h up, z south) → 0..1 across and down the frame */
function project(frame: number, x: number, h: number, z: number): P2 {
  const a = ((CAM.start + (360 * frame) / FRAMES) * Math.PI) / 180
  const ex = CAM.radius * Math.cos(a)
  const ey = CAM.radius * Math.sin(a)
  const len = Math.hypot(CAM.radius, CAM.height - CAM.target)
  const f = [-ex / len, -ey / len, (CAM.target - CAM.height) / len]
  const r = [-Math.sin(a), Math.cos(a), 0]
  const u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
  const p = [x - ex, -z - ey, h - CAM.height]
  const dot = (v: number[]) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]
  const d = dot(f)
  const k = CAM.lens / CAM.sensor
  return { x: 0.5 + (dot(r) / d) * k, y: 0.5 - (dot(u) / d) * k * CAM.aspect, d }
}

function hull(pts: P2[]) {
  const s = [...pts].sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (list: P2[]) => {
    const o: P2[] = []
    for (const p of list) {
      while (o.length > 1 && (o[o.length - 1].x - o[o.length - 2].x) * (p.y - o[o.length - 2].y) - (o[o.length - 1].y - o[o.length - 2].y) * (p.x - o[o.length - 2].x) <= 0) o.pop()
      o.push(p)
    }
    return o.slice(0, -1)
  }
  return [...half(s), ...half(s.reverse())]
}
const inside = (h: P2[], p: P2) => h.every((a, i) => (h[(i + 1) % h.length].x - a.x) * (p.y - a.y) - (h[(i + 1) % h.length].y - a.y) * (p.x - a.x) >= 0)

function shapeOf(b: BuildingData, frame: number) {
  const { x0, x1, y0, y1 } = b.bounds
  const pts: P2[] = []
  for (const x of [x0, x1])
    for (const y of [y0, y1]) {
      const [wx, wz] = b.toWorld(x, y)
      pts.push(project(frame, wx, 0, wz), project(frame, wx, b.height, wz))
    }
  return { b, hull: hull(pts), top: project(frame, b.world.x, b.height + 3, b.world.z) }
}

type Selection = { base: string; building: BuildingData; floor?: number }
export function SiteSpin({ selection }: { selection?: Selection } = {}) {
  const toBuilding = (id: string) => selection ? selection.base + '/' + id : VIEWER + '/b/' + id
  const l = useL()
  const t = useT()
  useStore((s) => s.lang)
  useStore((s) => s.dataVersion)
  const [frame, setFrame] = useState(selection ? 3 : 0)
  const [prev, setPrev] = useState(selection ? 3 : 0)
  const [ready, setReady] = useState<Set<number>>(() => new Set())
  const [near, setNear] = useState(false)
  const [hover, setHover] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1600, h: 900 })
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)
  const small = !selection && size.w * Math.min(window.devicePixelRatio || 1, 2) < 1000

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), { rootMargin: '300px' })
    io.observe(el)
    return () => (ro.disconnect(), io.disconnect())
  }, [])

  const go = (i: number) => {
    const n = mod(i)
    if (n === frame) return
    setPrev(frame)
    setFrame(n)
  }
  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, from: frame, moved: false }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (!d.moved && Math.abs(dx) > 8) {
      d.moved = true
      box.current?.setPointerCapture(e.pointerId)
    }
    // half the picture's width turns it a quarter
    if (d.moved) go(d.from - Math.round((dx / size.w) * (FRAMES / 2)))
  }
  const up = () => {
    // a drag that ends on a building must not open it
    if (drag.current?.moved) setTimeout(() => (drag.current = null), 0)
    else drag.current = null
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') go(frame - 1)
    else if (e.key === 'ArrowRight') go(frame + 1)
    else return
    e.preventDefault()
  }

  // the picture covers the box: on phones its sides are cropped
  const s = Math.max(size.w, size.h * CAM.aspect)
  const px = (p: P2) => ({ x: size.w / 2 + (p.x - 0.5) * s, y: size.h / 2 + ((p.y - 0.5) * s) / CAM.aspect })
  const shapes = useMemo(() => BUILDINGS.map((b) => shapeOf(b, frame)).sort((a, b) => b.top.d - a.top.d), [frame])
  // where labels would cover each other, the one further away moves up
  const phone = size.w < 700
  const lw = selection ? 46 : phone ? 88 : 108
  const lh = phone ? 46 : 56
  const spots = new Map<string, { x: number; y: number }>()
  for (const { b, top } of [...shapes].reverse()) {
    if (b.spec.use && b.spec.use !== 'residential') continue
    const p = px(top)
    if (selection) {
      p.x = Math.min(size.w - 24, Math.max(24, p.x))
      p.y = Math.max(54, p.y - 8)
    }
    for (let k = 0; k < 4; k++) {
      const hit = [...spots.values()].find((o) => Math.abs(o.x - p.x) < lw && Math.abs(o.y - p.y) < lh)
      if (!hit) break
      p.y = hit.y - lh
    }
    if (selection) p.y = Math.max(48, p.y)
    spots.set(b.id, p)
  }
  const side = Math.round(frame / (FRAMES / 4)) % 4

  const focus = selection?.floor ? selection.building : undefined
  const marker = focus && selection?.floor ? px(project(frame, focus.world.x, (selection.floor - .5) * focus.spec.floorHeight, focus.world.z)) : null
  // Turn toward the selected tower on entry, keeping rear towers visible.
  useEffect(() => {
    if (!focus) return
    const direction = Math.atan2(-focus.world.z, focus.world.x) * 180 / Math.PI
    const nearest = mod(Math.round((direction - CAM.start) / (360 / FRAMES)))
    setFrame(i => Math.cos((i - nearest) * 2 * Math.PI / FRAMES) > 0.3 ? i : nearest)
  }, [focus])
  const dx = marker ? size.w/2 - marker.x : 0
  const dy = marker ? size.h/2 - marker.y : 0
  const zoom = marker ? Math.max(1.22, 1 + 2*Math.abs(dx)/size.w, 1 + 2*Math.abs(dy)/size.h) : 1
  return (
    <div className="spin">
      <div
        ref={box}
        className="spin-stage"
        role="group"
        aria-label={l(TX.view)}
        tabIndex={0}
        onKeyDown={key}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
      >
        {near &&
          Array.from({ length: FRAMES }, (_, i) => (
            <img
              key={i}
              src={url(i, small)}
              style={selection ? {transform: 'translate('+dx*zoom+'px,'+dy*zoom+'px) scale('+zoom+')'} : undefined}
              alt=""
              draggable={false}
              className={i === frame ? 'on' : i === prev ? 'was' : undefined}
              onLoad={() => setReady((r) => new Set(r).add(i))}
            />
          ))}
        {!focus && <svg className="spin-areas" width={size.w} height={size.h} aria-hidden="true">
          {shapes.filter(({b}) => !selection || !b.spec.use || b.spec.use === 'residential').map(({ b, hull: h }) => (
            <a key={b.id} href={toBuilding(b.id)} tabIndex={-1} onPointerEnter={() => setHover(b.id)} onPointerLeave={() => setHover(null)}>
              <polygon className={hover === b.id ? 'on' : undefined} points={h.map(px).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} />
            </a>
          ))}
        </svg>}
        {focus && selection && <span className="ex-pin">{t('floorN', {n: selection.floor!})}</span>}
        {!focus && shapes.map(({ b, top }, i) => {
          const low = !!b.spec.use && b.spec.use !== 'residential'
          if (selection && low) return null
          // small buildings behind a tower lose their label in that frame
          if (low && shapes.slice(i + 1).some((o) => o.b.height > b.height + 9 && inside(o.hull, top))) return null
          const p = spots.get(b.id) ?? px(top)
          if (selection) return <a key={b.id} className="ex-marker" aria-current={selection.building.id===b.id ? 'true' : undefined}
            aria-label={t('buildingN', {n:b.label})} href={toBuilding(b.id)} style={{left:p.x, top:p.y}} draggable={false}>{b.label}</a>
          return (
            <a key={b.id} className={`spin-label${low ? ' low' : ''}${hover === b.id ? ' on' : ''}`} style={{ left: p.x, top: p.y }} href={toBuilding(b.id)} draggable={false}>
              <b>{low ? l(b.spec.use === 'service' ? TX.service : TX.daycare) : t('buildingN', { n: b.label })}</b>
              {!low && <small>{l(TX.free).replace('{n}', String(b.units.filter((u) => u.status === 'available').length))}</small>}
            </a>
          )
        })}
        <div className="spin-bar">
          <button className="spin-arrow" onClick={() => go(frame - 1)} aria-label={l(TX.left)}>
            ‹
          </button>
          <span className="spin-hint">{ready.size < FRAMES && near ? `${Math.round((ready.size / FRAMES) * 100)}%` : l(TX.drag)}</span>
          <button className="spin-arrow" onClick={() => go(frame + 1)} aria-label={l(TX.right)}>
            ›
          </button>
        </div>
      </div>
      <div className="spin-sides">
        {SIDES.map((x, i) => (
          <button key={i} className={side === i ? 'on' : undefined} aria-pressed={side === i} onClick={() => go((i * FRAMES) / 4)}>
            <img src={url((i * FRAMES) / 4, true)} alt="" loading="lazy" />
            <span>{l(x)}</span>
          </button>
        ))}
      </div>
      <p className="note">{l(TX.note)}</p>
    </div>
  )
}
