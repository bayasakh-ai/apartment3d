// Stairs, lifts and entrance doors on the opened floor. One lift travels to the floor you choose.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { BuildingData } from '../data/building'
import type { Box3 } from '../plan/exterior'
import { DOOR_H, LIFT_CAR, doorBoxes, stairBoxes, wellBoxes } from '../plan/core'
import { boxes3Geometry } from '../plan/geometry'
import type { PlanCore } from '../plan/types'
import { useStore } from '../store'
import { CUT_HEIGHT } from './geoms'
import { dirtyShadows } from './frame'

const stepMat = new MeshStandardMaterial({ color: '#c4beb4', roughness: 0.85 })
const edgeMat = new MeshStandardMaterial({ color: '#5b554d', roughness: 0.8 })
const spineMat = new MeshStandardMaterial({ color: '#efece6', roughness: 0.9 })
const wellMat = new MeshStandardMaterial({ color: '#8f8a82', roughness: 0.95 })
const leafMat = new MeshStandardMaterial({ color: '#6a4a35', roughness: 0.55 })
const frameMat = new MeshStandardMaterial({ color: '#3b3632', roughness: 0.6 })
const steelMat = new MeshStandardMaterial({ color: '#b9bec2', metalness: 0.75, roughness: 0.32 })
const carGlassMat = new MeshStandardMaterial({ color: '#cfe3ee', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false })
const carFloorMat = new MeshStandardMaterial({ color: '#e9dcc4', roughness: 0.6, emissive: '#ffcf8a', emissiveIntensity: 0.35 })
const lampMat = new MeshBasicMaterial({ color: '#ffe9c4' })

const EMPTY = new BufferGeometry()
type Parts = Record<'steps' | 'edges' | 'spine' | 'well' | 'leaf' | 'frame', BufferGeometry>
const cache = new Map<string, Parts>()
function partsOf(b: BuildingData, pi: number, full: boolean): Parts {
  const key = `${b.id}:${pi}:${full}`
  let p = cache.get(key)
  if (!p) {
    const plan = b.plans[pi]
    const top = full ? b.spec.floorHeight : CUT_HEIGHT
    const g = (x: Box3[]) => (x.length ? boxes3Geometry(x, b.toWorld) : EMPTY)
    const s = plan.core ? stairBoxes(plan.core, b.spec.floorHeight, top) : { steps: [], edges: [], spine: [] }
    const d = doorBoxes(plan, full ? b.spec.wallHeight : CUT_HEIGHT)
    p = { steps: g(s.steps), edges: g(s.edges), spine: g(s.spine), well: g(plan.core ? wellBoxes(plan.core, b.spec.floorHeight * 4 + 0.6) : []), leaf: g(d.leaf), frame: g(d.frame) }
    cache.set(key, p)
  }
  return p
}

/** The cabin, built around its own middle: glass sides in a steel frame, a warm floor and a lit roof edge. */
function carParts(w: number, d: number) {
  const id = (x: number, y: number): [number, number] => [x, y]
  const x = w / 2
  const y = d / 2
  const p = 0.05
  const H = LIFT_CAR
  const steel: Box3[] = []
  for (const [a, b] of [[-x, -y], [x - p, -y], [-x, y - p], [x - p, y - p]]) steel.push({ x0: a, x1: a + p, y0: b, y1: b + p, z0: 0, z1: H })
  for (const z of [0, H - p]) {
    steel.push({ x0: -x, x1: x, y0: -y, y1: -y + p, z0: z, z1: z + p }, { x0: -x, x1: x, y0: y - p, y1: y, z0: z, z1: z + p })
    steel.push({ x0: -x, x1: -x + p, y0: -y, y1: y, z0: z, z1: z + p }, { x0: x - p, x1: x, y0: -y, y1: y, z0: z, z1: z + p })
  }
  // a handrail inside and the beam that carries it
  steel.push({ x0: -x + 0.1, x1: x - 0.1, y0: -y + 0.08, y1: -y + 0.12, z0: 0.9, z1: 0.94 }, { x0: -x, x1: x, y0: -0.06, y1: 0.06, z0: H, z1: H + 0.1 })
  const glass: Box3[] = [
    { x0: -x + p, x1: x - p, y0: -y + 0.01, y1: -y + 0.03, z0: p, z1: H - p },
    { x0: -x + p, x1: x - p, y0: y - 0.03, y1: y - 0.01, z0: p, z1: H - p },
  ]
  return {
    steel: boxes3Geometry(steel, id),
    glass: boxes3Geometry(glass, id),
    floor: boxes3Geometry([{ x0: -x + p, x1: x - p, y0: -y + p, y1: y - p, z0: 0, z1: 0.06 }], id),
    lamp: boxes3Geometry([{ x0: -x + 0.12, x1: x - 0.12, y0: -y + 0.1, y1: -y + 0.14, z0: H - 0.09, z1: H - 0.06 }, { x0: -x + 0.12, x1: x - 0.12, y0: y - 0.14, y1: y - 0.1, z0: H - 0.09, z1: H - 0.06 }], id),
  }
}

/** The floor's number painted on the lobby floor in front of the lifts. */
function FloorNumber({ b, core, n }: { b: BuildingData; core: PlanCore; n: number }) {
  const { mat, geo } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.fillStyle = '#4b4f63'
    g.font = '700 190px Onest, system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(n), 128, 140)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return { mat: new MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85, depthWrite: false }), geo: new PlaneGeometry(1.25, 1.25) }
  }, [n])
  const east = core.lobby !== 'w'
  const a = core.lifts[0].shaft
  const c = core.lifts[1]?.shaft ?? a
  const [x, z] = b.toWorld(east ? a.x1 + 1.2 : a.x0 - 1.2, (a.y0 + a.y1 + c.y0 + c.y1) / 4)
  // upright for the camera, which looks in from the building's outer side
  const turn = Math.round(Math.atan2(b.world.x, b.world.z) / (Math.PI / 2)) * (Math.PI / 2)
  return <mesh geometry={geo} material={mat} position={[x, 0.062, z]} rotation={[-Math.PI / 2, 0, turn]} />
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
/** where each building's lift is now, in metres above the ground floor */
const parked = new Map<string, number>()

function Lifts({ b, core, n, full }: { b: BuildingData; core: PlanCore; n: number; full: boolean }) {
  const car = useRef<Group>(null)
  const left = useRef<Mesh>(null)
  const right = useRef<Mesh>(null)
  const east = core.lobby !== 'w'
  // the lift nearer the stairs' door answers the call; the other one waits with closed doors
  const [mine, other] = core.landing === 's' ? [core.lifts[1] ?? core.lifts[0], core.lifts[0]] : [core.lifts[0], core.lifts[1] ?? core.lifts[0]]
  const target = b.floorBaseY(n)
  const trip = useRef({ to: NaN, from: 0, t: 0, took: 1, open: 0 })

  const w = mine.shaft.x1 - mine.shaft.x0 - 0.35
  const d = mine.shaft.y1 - mine.shaft.y0 - 0.3
  const parts = useMemo(() => carParts(w, d), [w, d])
  const doorH = full ? DOOR_H : CUT_HEIGHT
  const doorW = mine.door[1] - mine.door[0]
  const leafGeo = useMemo(() => boxes3Geometry([{ x0: -0.025, x1: 0.025, y0: -doorW / 4 + 0.005, y1: doorW / 4 - 0.005, z0: 0.02, z1: doorH }], (x, y) => [x, y]), [doorW, doorH])

  useFrame((state, dt) => {
    const g = car.current
    if (!g) return
    const s = trip.current
    const motion = useStore.getState().settings.motion
    if (s.to !== target) {
      s.from = parked.get(b.id) ?? 0
      // the camera needs a moment to arrive; far trips start closer so the ride stays short
      s.from = target + Math.max(-4 * b.spec.floorHeight, Math.min(4 * b.spec.floorHeight, s.from - target))
      s.to = target
      s.took = 1.4 + Math.abs(target - s.from) * 0.1
      s.t = motion ? (Math.abs(target - s.from) < 0.01 ? 0 : -0.7) : 99
      s.open = 0
    }
    if (s.t < s.took || s.open < 1) {
      s.t += dt
      const k = ease(Math.min(1, Math.max(0, s.t / s.took)))
      g.position.y = s.from + (target - s.from) * k - target
      if (k >= 1) s.open = motion ? Math.min(1, s.open + dt * 1.6) : 1
      parked.set(b.id, target + g.position.y)
      const slide = ease(s.open) * (doorW / 2 - 0.04)
      if (left.current && right.current) {
        left.current.position.z = midZ - doorW / 4 - slide
        right.current.position.z = midZ + doorW / 4 + slide
      }
      state.invalidate()
      dirtyShadows(2)
    }
  })

  const mid = (l: PlanCore['lifts'][number]) => (l.door[0] + l.door[1]) / 2
  const doorX = east ? mine.shaft.x1 + 0.08 : mine.shaft.x0 - 0.08
  const [cx, cz] = b.toWorld((mine.shaft.x0 + mine.shaft.x1) / 2, (mine.shaft.y0 + mine.shaft.y1) / 2)
  const [dx, midZ] = b.toWorld(doorX, mid(mine))
  const [, otherZ] = b.toWorld(doorX, mid(other))
  return (
    <>
      <group ref={car} position={[cx, 0, cz]}>
        <mesh geometry={parts.steel} material={steelMat} castShadow />
        <mesh geometry={parts.floor} material={carFloorMat} receiveShadow />
        <mesh geometry={parts.lamp} material={lampMat} />
        <mesh geometry={parts.glass} material={carGlassMat} />
      </group>
      <mesh ref={left} geometry={leafGeo} material={steelMat} position={[dx, 0, midZ - doorW / 4]} />
      <mesh ref={right} geometry={leafGeo} material={steelMat} position={[dx, 0, midZ + doorW / 4]} />
      {other !== mine && [-1, 1].map((q) => <mesh key={q} geometry={leafGeo} material={steelMat} position={[dx, 0, otherZ + (q * doorW) / 4]} />)}
    </>
  )
}

export function Core({ b, n, full }: { b: BuildingData; n: number; full: boolean }) {
  const pi = b.planIndexOf(n)
  const plan = b.plans[pi]
  const g = partsOf(b, pi, full)
  if (!plan.core && !plan.doors?.length) return null
  return (
    <>
      <mesh geometry={g.leaf} material={leafMat} castShadow receiveShadow />
      <mesh geometry={g.frame} material={frameMat} castShadow />
      {plan.core && (
        <>
          <mesh geometry={g.well} material={wellMat} receiveShadow />
          <mesh geometry={g.steps} material={stepMat} castShadow receiveShadow />
          <mesh geometry={g.edges} material={edgeMat} />
          <mesh geometry={g.spine} material={spineMat} castShadow receiveShadow />
          <Lifts b={b} core={plan.core} n={n} full={full} />
          <FloorNumber b={b} core={plan.core} n={n} />
        </>
      )}
    </>
  )
}
