import { renderedPlanFor } from './renderedPlan'
import { CameraControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { ACESFilmicToneMapping, AgXToneMapping, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { MAX_HEIGHT, SITE_SIZE, getBuilding, siteToWorld, type BuildingData } from '../data/building'
import type { PlanRoom, R } from '../plan/types'
import { useStore } from '../store'

const area = (r: R) => (r.x1 - r.x0) * (r.y1 - r.y0)
const gap = (a: R, b: R) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) + Math.max(0, a.y0 - b.y1, b.y0 - a.y1)

/** Stand inside the room's main rectangle, facing its largest window (or along its long side). */
function roomEye(b: BuildingData, room: PlanRoom, floor: number) {
  const main = [...room.rects].sort((a, b) => area(b) - area(a))[0]
  const c = new Vector2((main.x0 + main.x1) / 2, (main.y0 + main.y1) / 2)
  const half = new Vector2((main.x1 - main.x0) / 2, (main.y1 - main.y0) / 2)
  const wins = b.planOf(floor).windows.filter((w) => room.rects.some((r) => gap(r, w) < 0.4))
  wins.sort((a, b) => Math.max(b.x1 - b.x0, b.y1 - b.y0) - Math.max(a.x1 - a.x0, a.y1 - a.y0))
  let dir: Vector2
  if (wins[0]) {
    const w = wins[0]
    dir = new Vector2((w.x0 + w.x1) / 2 - c.x, (w.y0 + w.y1) / 2 - c.y).normalize()
  } else dir = half.x >= half.y ? new Vector2(1, 0) : new Vector2(0, 1)
  const side = new Vector2(-dir.y, dir.x)
  const reachBack = Math.abs(dir.x) * half.x + Math.abs(dir.y) * half.y
  const reachSide = Math.abs(side.x) * half.x + Math.abs(side.y) * half.y
  const stand = (back: number, aside: number) => c.clone().addScaledVector(dir, -reachBack * back).addScaledVector(side, reachSide * aside)
  const aim = (aside: number) => c.clone().addScaledVector(dir, reachBack).addScaledVector(side, -Math.sign(aside) * reachSide * 0.3)
  // not on top of furniture, and nothing tall (a TV, a wardrobe) in the first two metres of the view
  const things = b.planOf(floor).furniture.filter((f) => f.kind !== 'rug')
  const off = (f: R, p: Vector2) => Math.hypot(Math.max(f.x0 - p.x, 0, p.x - f.x1), Math.max(f.y0 - p.y, 0, p.y - f.y1))
  const clear = (p: Vector2, to: Vector2) => {
    const ray = to.clone().sub(p).normalize()
    let room = Math.min(1, ...things.map((f) => off(f, p) / 0.35))
    for (const t of [0.4, 0.8, 1.2, 1.6, 2]) for (const f of things) if ((f.kind === 'tv' || f.h > 1.2) && off(f, p.clone().addScaledVector(ray, t)) < 0.25) room = Math.min(room, t / 3)
    return room
  }
  const spots = [[0.75, 0.55], [0.75, -0.55], [0.4, 0.55], [0.4, -0.55], [0.8, 0], [0.8, 0.8], [0.8, -0.8], [0.1, 0.6], [0.1, -0.6]].map(([k, q]) => ({ eye: stand(k, q), look: aim(q || 1) }))
  // the first free spot, or the freest one
  const { eye, look } = spots.find((o) => clear(o.eye, o.look) >= 1) ?? spots.sort((p, q) => clear(q.eye, q.look) - clear(p.eye, p.look))[0]
  return { eye, look }
}

export function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const view = useStore((s) => s.view)
  const floor = useStore((s) => s.floor)
  const unitId = useStore((s) => s.unitId)
  const roomId = useStore((s) => s.roomId)
  const buildingId = useStore((s) => s.buildingId)
  const yard = useStore((s) => s.yard)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const gl = useThree((s) => s.gl)
  const motion = useStore((s) => s.settings.motion)

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const inside = view === 'room'
    // a nearer near-plane makes far surfaces flicker through each other
    camera.near = inside ? 0.05 : view === 'unit' ? 0.4 : 1
    camera.fov = inside ? 72 : 42 // wide lens inside, like real-estate photos
    camera.updateProjectionMatrix()
    // outside: the film look of the Blender pictures; inside: the rooms' own colours
    gl.toneMapping = inside ? ACESFilmicToneMapping : AgXToneMapping
    gl.toneMappingExposure = inside ? 1 : 1.5

    // orbit limits: outside you orbit around a target; inside you look around from one spot
    c.minDistance = inside ? 0.01 : 4
    const b = getBuilding(buildingId)
    const SIZE = b.size
    const HEIGHT = b.height
    c.maxDistance = inside ? 0.2 : SITE_SIZE * 2.2 + MAX_HEIGHT * 2
    c.minPolarAngle = inside ? 0.35 : 0.05
    c.maxPolarAngle = inside ? Math.PI - 0.35 : Math.PI / 2 - 0.04
    c.dollySpeed = inside ? 0 : 1
    c.truckSpeed = inside ? 0 : 1
    c.azimuthRotateSpeed = inside ? -0.4 : 1 // drag feels like turning your head
    c.polarRotateSpeed = inside ? -0.4 : 1

    const { x: bx, z: bz } = b.world
    // tall phone screens need the camera further back to fit the same width
    const fit = Math.max(1, 1.15 / camera.aspect)
    if (view === 'site' && yard) {
      // between the towers, with the playground and the fountain in one picture
      const tall = camera.aspect < 1
      const [ex, ez] = tall ? siteToWorld(64, 64) : siteToWorld(70.5, 63.5)
      const [tx, tz] = tall ? siteToWorld(62, 42.5) : siteToWorld(67.5, 44.5)
      // narrower windows look from higher up, so that the fountain stays in the picture
      const wide = Math.min(1, camera.aspect / 1.75)
      c.setLookAt(ex, tall ? 30 : 20 + (1 - wide) * 45, ez, tall ? tx : tx + (1 - wide) * 12, 0.5, tz, true)
      return
    }
    if (view === 'site') {
      // whole хотхон from the south-east, high enough to read the layout
      const d = (SITE_SIZE * 1.02 + MAX_HEIGHT) * fit
      c.setLookAt(d * 0.35, d * 0.75, d * 0.95, 0, MAX_HEIGHT * 0.42, 0, true)
      return
    }
    if (view === 'building') {
      // on wide windows the header covers the top, so stand further back to keep the roof in view
      const wide = camera.aspect > 1 && b.spec.floors > 3
      const dist = Math.max(SIZE * 2.4, HEIGHT * (wide ? 2.05 : 1.75)) * fit
      // look at the building from outside the site centre, so its neighbours stay behind it
      const out = { x: bx, z: bz }
      const len = Math.hypot(out.x, out.z)
      const ox = len > 1 ? out.x / len : 0.52
      const oz = len > 1 ? out.z / len : -0.85
      if (b.spec.floors <= 3) {
        // a low building between towers: closer and from above, square to its long side
        const d = SIZE * 1.25 * fit
        c.setLookAt(bx + ox * d + oz * d * 0.12, SIZE * 0.72 * fit, bz + oz * d - ox * d * 0.12, bx, HEIGHT * 0.3, bz, true)
        return
      }
      c.setLookAt(bx + ox * dist + oz * dist * 0.35, HEIGHT * 0.55 + SIZE * 0.25, bz + oz * dist - ox * dist * 0.35, bx, HEIGHT * (wide ? 0.56 : 0.42), bz, true)
      return
    }
    if (view === 'floor' && floor !== null) {
      const y = b.floorBaseY(floor)
      const len = Math.hypot(bx, bz)
      const ox = len > 1 ? bx / len : 0.45
      const oz = len > 1 ? bz / len : -0.9
      const d = SIZE * 1.05 * fit
      c.setLookAt(bx + ox * d, y + SIZE * 0.9, bz + oz * d, bx, y, bz, true)
      return
    }
    const unit = b.findUnit(unitId)
    if (!unit) return
    const toWorld = b.toWorld
    const y = b.floorBaseY(unit.floor)

    if (view === 'unit') {
      const [ux, uz] = toWorld(unit.cx, unit.cy)
      const s = Math.max(unit.bbox.x1 - unit.bbox.x0, unit.bbox.y1 - unit.bbox.y0)
      const out = new Vector2(ux - bx, uz - bz)
      if (out.length() < 1) out.set(bx, bz)
      if (out.length() < 1) out.set(0, -1)
      // long low buildings sit between towers: look in across the long side, never from the ends
      const bw = b.bounds.x1 - b.bounds.x0
      const bd = b.bounds.y1 - b.bounds.y0
      if (bw > bd * 1.5) out.set(0, out.y >= 0 ? 1 : -1)
      else if (bd > bw * 1.5) out.set(out.x >= 0 ? 1 : -1, 0)
      out.normalize()
      const rp = renderedPlanFor(b, unit)
      if (rp) {
        // the rendered plan: look almost straight down on it, north up
        const { x0, y0, x1, y1 } = rp.rect
        const [px, pz] = toWorld((x0 + x1) / 2, (y0 + y1) / 2)
        // fit the picture to the free part of the screen (on phones the sun bar covers the canvas foot)
        const phone = camera.aspect < 0.9
        const share = phone ? 0.85 : 1
        const tan = Math.tan((camera.fov * Math.PI) / 360) * 2
        const viewH = Math.max((y1 - y0) * 1.2, ((x1 - x0) * 1.1) / (camera.aspect / share)) / share
        const d = viewH / tan
        const down = phone ? viewH * -0.06 : 0 // between the top bar and the sun bar
        // from the south, tilted about 40° so the cut walls show their height (a dollhouse view)
        // the full model has whole walls, so it is seen from higher up, into the rooms
        if (rp.model) c.setLookAt(px + d * 0.06, y + d * 1.02, pz + down + d * 0.36, px, y + 0.6, pz + down, true)
        else c.setLookAt(px + d * 0.12, y + d * 0.8, pz + down + d * 0.62, px, y + 0.4, pz + down, true)
        return
      }
      const d = s * 0.8 + 4
      c.setLookAt(ux + out.x * d + out.y * d * 0.35, y + s * 1.1 + 4, uz + out.y * d - out.x * d * 0.35, ux, y, uz, true)
      return
    }

    const room = unit.rooms.find((r) => r.id === roomId)
    if (!room) return
    const { eye, look } = roomEye(b, room, unit.floor)
    const [ex, ez] = toWorld(eye.x, eye.y)
    const [lx, lz] = toWorld(look.x, look.y)
    const e = new Vector3(ex, y + 1.6, ez)
    const flat = Math.hypot(lx - ex, lz - ez)
    const dir = new Vector3(lx - ex, -0.22 * flat, lz - ez).normalize().multiplyScalar(0.1)
    const t = e.clone().add(dir)
    c.setLookAt(e.x, e.y, e.z, t.x, t.y, t.z, true)
  }, [view, floor, unitId, roomId, buildingId, yard, camera, gl])

  return <CameraControls ref={ref} makeDefault smoothTime={motion ? 0.55 : 0.05} />
}
