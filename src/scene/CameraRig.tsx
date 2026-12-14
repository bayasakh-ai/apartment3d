import { CameraControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { BUILDING, findUnit, floorBaseY, unitToWorld } from '../data/building'
import { useStore } from '../store'

const TOP = BUILDING.floors.length * BUILDING.floorHeight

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
    c.maxDistance = inside ? 0.2 : 160
    c.minPolarAngle = inside ? 0.35 : 0.05
    c.maxPolarAngle = inside ? Math.PI - 0.35 : Math.PI / 2 - 0.04
    c.dollySpeed = inside ? 0 : 1
    c.truckSpeed = inside ? 0 : 1
    c.azimuthRotateSpeed = inside ? -0.4 : 1 // drag feels like turning your head
    c.polarRotateSpeed = inside ? -0.4 : 1

    if (view === 'building') {
      c.setLookAt(38, TOP * 0.75, -62, 0, TOP * 0.42, 0, true)
      return
    }
    if (view === 'floor' && floor !== null) {
      const y = floorBaseY(floor)
      c.setLookAt(14, y + 24, -26, 0, y, 0, true)
      return
    }
    const unit = findUnit(unitId)
    if (!unit) return
    const y = floorBaseY(unit.floor)
    const t = unit.type

    if (view === 'unit') {
      const [cx, cz] = unitToWorld(unit, t.width / 2, t.depth / 2)
      const [ox, oz] = unitToWorld(unit, t.width / 2 + 2, -6) // stand outside, on the window side
      c.setLookAt(ox, y + 11, oz, cx, y, cz, true)
      return
    }

    const room = t.plan.find((r) => r.id === roomId)
    if (!room) return
    // stand in the inner corner of the room and look diagonally towards the window side
    const [ex, ez] = unitToWorld(unit, room.x + room.w * 0.85, room.y + room.d * 0.88)
    const [wx, wz] = unitToWorld(unit, room.x + room.w * 0.3, room.y)
    const eye = new Vector3(ex, y + 1.6, ez)
    const flat = Math.hypot(wx - ex, wz - ez)
    const dir = new Vector3(wx - ex, -0.25 * flat, wz - ez).normalize().multiplyScalar(0.1)
    const target = eye.clone().add(dir)
    c.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, true)
  }, [view, floor, unitId, roomId, camera])

  return <CameraControls ref={ref} makeDefault smoothTime={0.55} />
}
