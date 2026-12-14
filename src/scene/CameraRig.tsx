import { CameraControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { PerspectiveCamera, Vector2, Vector3 } from 'three'
import { HEIGHT, PLAN, SIZE, findUnit, floorBaseY, toWorld } from '../data/building'
import type { PlanRoom, R } from '../plan/types'
import { useStore } from '../store'

const area = (r: R) => (r.x1 - r.x0) * (r.y1 - r.y0)
const gap = (a: R, b: R) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) + Math.max(0, a.y0 - b.y1, b.y0 - a.y1)

/** Stand inside the room's main rectangle, facing its largest window (or along its long side). */
function roomEye(room: PlanRoom) {
  const main = [...room.rects].sort((a, b) => area(b) - area(a))[0]
  const c = new Vector2((main.x0 + main.x1) / 2, (main.y0 + main.y1) / 2)
  const half = new Vector2((main.x1 - main.x0) / 2, (main.y1 - main.y0) / 2)
  const wins = PLAN.windows.filter((w) => room.rects.some((r) => gap(r, w) < 0.4))
  wins.sort((a, b) => Math.max(b.x1 - b.x0, b.y1 - b.y0) - Math.max(a.x1 - a.x0, a.y1 - a.y0))
  let dir: Vector2
  if (wins[0]) {
    const w = wins[0]
    dir = new Vector2((w.x0 + w.x1) / 2 - c.x, (w.y0 + w.y1) / 2 - c.y).normalize()
  } else dir = half.x >= half.y ? new Vector2(1, 0) : new Vector2(0, 1)
  const side = new Vector2(-dir.y, dir.x)
  const reachBack = Math.abs(dir.x) * half.x + Math.abs(dir.y) * half.y
  const reachSide = Math.abs(side.x) * half.x + Math.abs(side.y) * half.y
  const eye = c.clone().addScaledVector(dir, -reachBack * 0.75).addScaledVector(side, reachSide * 0.55)
  const look = c.clone().addScaledVector(dir, reachBack).addScaledVector(side, -reachSide * 0.3)
  return { eye, look }
}

export function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const view = useStore((s) => s.view)
  const floor = useStore((s) => s.floor)
  const unitId = useStore((s) => s.unitId)
  const roomId = useStore((s) => s.roomId)
  const camera = useThree((s) => s.camera) as PerspectiveCamera

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const inside = view === 'room'
    camera.fov = inside ? 72 : 42 // wide lens inside, like real-estate photos
    camera.updateProjectionMatrix()

    // orbit limits: outside you orbit around a target; inside you look around from one spot
    c.minDistance = inside ? 0.01 : 4
    c.maxDistance = inside ? 0.2 : SIZE * 6 + HEIGHT * 3
    c.minPolarAngle = inside ? 0.35 : 0.05
    c.maxPolarAngle = inside ? Math.PI - 0.35 : Math.PI / 2 - 0.04
    c.dollySpeed = inside ? 0 : 1
    c.truckSpeed = inside ? 0 : 1
    c.azimuthRotateSpeed = inside ? -0.4 : 1 // drag feels like turning your head
    c.polarRotateSpeed = inside ? -0.4 : 1

    if (view === 'building') {
      const dist = Math.max(SIZE * 2.4, HEIGHT * 1.75)
      c.setLookAt(dist * 0.52, HEIGHT * 0.55 + SIZE * 0.25, -dist * 0.85, 0, HEIGHT * 0.42, 0, true)
      return
    }
    if (view === 'floor' && floor !== null) {
      const y = floorBaseY(floor)
      c.setLookAt(SIZE * 0.5, y + SIZE * 0.9, -SIZE * 0.95, 0, y, 0, true)
      return
    }
    const unit = findUnit(unitId)
    if (!unit) return
    const y = floorBaseY(unit.floor)

    if (view === 'unit') {
      const [ux, uz] = toWorld(unit.cx, unit.cy)
      const s = Math.max(unit.bbox.x1 - unit.bbox.x0, unit.bbox.y1 - unit.bbox.y0)
      const out = new Vector2(ux, uz)
      if (out.length() < 1) out.set(0, -1)
      out.normalize()
      const d = s * 0.8 + 4
      c.setLookAt(ux + out.x * d + out.y * d * 0.35, y + s * 1.1 + 4, uz + out.y * d - out.x * d * 0.35, ux, y, uz, true)
      return
    }

    const room = unit.rooms.find((r) => r.id === roomId)
    if (!room) return
    const { eye, look } = roomEye(room)
    const [ex, ez] = toWorld(eye.x, eye.y)
    const [lx, lz] = toWorld(look.x, look.y)
    const e = new Vector3(ex, y + 1.6, ez)
    const flat = Math.hypot(lx - ex, lz - ez)
    const dir = new Vector3(lx - ex, -0.22 * flat, lz - ez).normalize().multiplyScalar(0.1)
    const t = e.clone().add(dir)
    c.setLookAt(e.x, e.y, e.z, t.x, t.y, t.z, true)
  }, [view, floor, unitId, roomId, camera])

  return <CameraControls ref={ref} makeDefault smoothTime={0.55} />
}
