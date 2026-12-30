import type { ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, Suspense } from 'react'
import { Color, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, DoubleSide, Vector4 } from 'three'
import { STATUS_COLOR, type BuildingData, type Unit } from '../data/building'
import type { PlanFurniture, PlanRoom, RoomKind } from '../plan/types'
import { useBuilding, useStore } from '../store'
import { sunState } from './sun'
import { mainRect } from '../plan/furnish'
import { floorMaterial, tileMaterial, wallMaterial, wallTintMaterial } from './finishes'
import { furnitureGeometry } from './furnitureModels'
import { Core } from './Core'
import { railingTexture } from './facade'
import { geoOf, interiorOf, roomFloorGeometry } from './geoms'
import { renderedPlanFor, type RenderedPlan } from './renderedPlan'
import { ApartmentModel } from './ApartmentModel'

const ROOM_FLOOR: Record<RoomKind, string> = {
  living: '#c39a70',
  bedroom: '#b48a63',
  kitchen: '#d9d4cb',
  bath: '#cdd6da',
  hall: '#b89d82',
  corridor: '#d6d0c6',
  balcony: '#bdb7ae',
  other: '#c8bfb2',
}
const furnitureMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })

const wallMat = new MeshStandardMaterial({ color: '#f2efe9', roughness: 0.9 })
const glassMat = new MeshStandardMaterial({ color: '#a9d0e6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25, depthWrite: false })
const slabMat = new MeshStandardMaterial({ color: '#cfc9bf', roughness: 0.9 })
// lit by itself: from below, the green of the ground would colour it
const ceilingMat = new MeshStandardMaterial({ color: '#8d8b87', roughness: 0.95, emissive: '#d9d6d0', emissiveIntensity: 0.75 })
const frameMat = new MeshStandardMaterial({ color: '#2b3035', metalness: 0.6, roughness: 0.35 })
const paneMat = new MeshStandardMaterial({ color: '#a9bcc4', metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false, side: DoubleSide })
const railMat = new MeshStandardMaterial({ map: railingTexture(), roughness: 0.6, transparent: true, depthWrite: false, side: DoubleSide })

const isClick = (e: ThreeEvent<MouseEvent>) => e.delta < 6 // ignore clicks that were really drags

function RoomFloor({ b, room, units, pi }: { b: BuildingData; room: PlanRoom; units: Unit[]; pi: number }) {
  const view = useStore((s) => s.view)
  const selectedId = useStore((s) => s.unitId)
  const hoverUnit = useStore((s) => s.hoverUnit)
  useStore((s) => s.dataVersion) // re-render when live statuses/prices arrive
  const roomsFilter = useStore((s) => s.roomsFilter)
  const { goUnit, goRoom, setHoverUnit } = useStore.getState()

  const unit = room.unit ? units.find((u) => u.slot === room.unit) ?? null : null
  const focus = view === 'unit' || view === 'room'
  const selected = !!unit && unit.id === selectedId
  const filteredOut = !!unit && roomsFilter !== null && unit.roomCount !== roomsFilter

  const floorStyle = useStore((s) => s.floorStyle)
  let color: string | Color = ROOM_FLOOR[room.kind]
  if (focus) color = selected ? ROOM_FLOOR[room.kind] : unit ? '#a7a49e' : '#bdb8b0'
  else if (unit) {
    const c = new Color(filteredOut ? '#9c9a95' : STATUS_COLOR[unit.status])
    if (hoverUnit === unit.id) c.offsetHSL(0, 0, 0.12)
    color = c
  }
  // the opened apartment shows its real finishes: chosen floor in dry rooms, tiles in bathrooms
  const finished = focus && selected && room.kind !== 'balcony' && room.kind !== 'corridor'
  // the shared hall and corridors are tiled
  const finishMat = room.kind === 'corridor' ? tileMaterial() : finished ? (room.kind === 'bath' ? tileMaterial() : floorMaterial(floorStyle)) : null

  // one plain material per room, recoloured in place (never swapped in and out as a child)
  const plainMat = useMemo(() => new MeshStandardMaterial({ roughness: 0.85 }), [])
  useEffect(() => () => plainMat.dispose(), [plainMat])
  plainMat.color.set(color)

  return (
    <mesh
      geometry={roomFloorGeometry(b, room.id, pi)}
      material={finishMat ?? plainMat}
      receiveShadow
      onPointerOver={(e) => {
        e.stopPropagation()
        if (view === 'floor' && unit) setHoverUnit(unit.id)
      }}
      onPointerOut={() => setHoverUnit(null)}
      onClick={(e) => {
        if (!unit) return
        e.stopPropagation()
        if (!isClick(e)) return
        if (selected && focus) goRoom(room.id)
        else goUnit(unit.id, unit.floor)
      }}
    >
    </mesh>
  )
}

/** Warm ceiling lights in the selected apartment once it gets dark outside. */
function NightLights({ b, unit }: { b: BuildingData; unit: Unit }) {
  const hour = useStore((s) => s.hour)
  const season = useStore((s) => s.season)
  const night = sunState(hour, season).night
  if (night < 0.15) return null
  return (
    <>
      {unit.rooms
        .filter((r) => r.kind !== 'corridor')
        .slice(0, 8)
        .map((r) => {
          const [x, z] = b.toWorld(r.cx, r.cy)
          return <pointLight key={r.id} position={[x, b.spec.wallHeight - 0.35, z]} color="#ffd29a" intensity={night * Math.min(14, 3 + r.area * 0.6)} distance={9} decay={2} />
        })}
    </>
  )
}

const ROT: Record<'n' | 's' | 'w' | 'e', number> = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }

/** Which way a piece without a stored direction faces: away from the nearest wall of its room. */
function guessFace(f: PlanFurniture, room: PlanRoom | undefined): 'n' | 's' | 'w' | 'e' | undefined {
  const r = room && mainRect(room)
  if (!r) return undefined
  const d: ['n' | 's' | 'w' | 'e', number][] = [
    ['s', f.y0 - r.y0],
    ['n', r.y1 - f.y1],
    ['e', f.x0 - r.x0],
    ['w', r.x1 - f.x1],
  ]
  return d.sort((a, b) => a[1] - b[1])[0][0]
}

function Furniture({ b, f, room }: { b: BuildingData; f: PlanFurniture; room?: PlanRoom }) {
  const [x, z] = b.toWorld((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2)
  const free = f.kind === 'rug' || f.kind === 'dining' || f.kind === 'table' || f.kind === 'plant'
  const face = free ? undefined : f.face ?? guessFace(f, room)
  const sx = f.x1 - f.x0
  const sz = f.y1 - f.y0
  const sideways = face === 'e' || face === 'w'
  const geo = furnitureGeometry(f.kind, sideways ? sz : sx, sideways ? sx : sz, f.h)
  return <mesh geometry={geo} material={furnitureMat} position={[x, 0.05, z]} rotation-y={face ? ROT[face] : 0} castShadow receiveShadow />
}

/** The rendered top-down picture laid on the floor, with the real walls standing on it (cut like a dollhouse). */
function RenderedPlanBoard({ b, rp }: { b: BuildingData; rp: RenderedPlan }) {
  const { x0, y0, x1, y1 } = rp.rect
  const [cx, cz] = b.toWorld((x0 + x1) / 2, (y0 + y1) / 2)
  const geo = useMemo(() => new PlaneGeometry(x1 - x0, y1 - y0), [x0, y0, x1, y1])
  const mat = useMemo(() => {
    const tex = new TextureLoader().load(rp.tour!.plan!)
    tex.colorSpace = SRGBColorSpace
    tex.anisotropy = 8
    tex.repeat.set(rp.flipX ? -1 : 1, rp.flipY ? -1 : 1)
    tex.offset.set(rp.flipX ? 1 : 0, rp.flipY ? 1 : 0)
    return new MeshBasicMaterial({ map: tex, toneMapped: false })
  }, [rp.tour?.plan, rp.flipX, rp.flipY])
  useEffect(() => () => (geo.dispose(), mat.map?.dispose(), mat.dispose()), [geo, mat])
  return <mesh geometry={geo} material={mat} position={[cx, 0.07, cz]} rotation-x={-Math.PI / 2} />
}

/** The plain cut walls and glass, left out where a furnished model brings its own (they would poke through its walls). */
function WallsAround({ b, pi, slot }: { b: BuildingData; pi: number; slot: string }) {
  const [walls, glass] = useMemo(() => {
    const rects = b.plans[pi].rooms.filter((r) => r.unit === slot).flatMap((r) => r.rects).map((r) => {
      const [ax, az] = b.toWorld(r.x0, r.y0)
      const [bx, bz] = b.toWorld(r.x1, r.y1)
      return new Vector4(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))
    })
    return [wallMat, glassMat].map((base) => {
      const m = base.clone()
      m.onBeforeCompile = (s) => {
        s.uniforms.uRooms = { value: rects }
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan = position.xz;')
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec2 vPlan;\nuniform vec4 uRooms[${rects.length}];`)
          .replace('void main() {', `void main() {\nfor (int i = 0; i < ${rects.length}; i++) { vec4 r = uRooms[i]; if (vPlan.x > r.x - 0.126 && vPlan.y > r.y - 0.126 && vPlan.x < r.z + 0.126 && vPlan.y < r.w + 0.126) discard; }`)
      }
      m.customProgramCacheKey = () => `around-${rects.length}`
      return m
    })
  }, [b, pi, slot])
  useEffect(() => () => (walls.dispose(), glass.dispose()), [walls, glass])
  const IN = interiorOf(b, pi)
  return (
    <>
      <mesh geometry={IN.wallsCut} material={walls} castShadow receiveShadow />
      <mesh geometry={IN.glassCut} material={glass} />
    </>
  )
}

export function FloorInterior() {
  const floor = useStore((s) => s.floor)
  const view = useStore((s) => s.view)
  const unitId = useStore((s) => s.unitId)
  const b = useBuilding()
  const wallStyle = useStore((s) => s.wallStyle)
  if (floor === null || view === 'building' || view === 'site') return null

  const pi = b.planIndexOf(floor)
  const plan = b.plans[pi]
  const GEO = geoOf(b, pi)
  const IN = interiorOf(b, pi)
  const units = b.floors.find((f) => f.number === floor)?.units ?? []
  const selected = units.find((u) => u.id === unitId)
  const rp = view === 'unit' ? renderedPlanFor(b, selected) : null
  const full = (view === 'unit' && !rp) || view === 'room'
  const balconies = useStore.getState().balconies && units.length > 0
  // walls take the chosen finish when an apartment is open (neighbours' walls get it too: shared walls)
  const walls = view === 'room' ? wallMaterial(wallStyle) : full ? wallTintMaterial(wallStyle) : wallMat

  const plainWalls = (
    <>
      <mesh geometry={full ? IN.wallsFull : IN.wallsCut} material={walls} castShadow receiveShadow />
      <mesh geometry={full ? IN.glassFull : IN.glassCut} material={glassMat} />
    </>
  )

  return (
    <group position-y={b.floorBaseY(floor)}>
      <mesh geometry={GEO.floorSlab} material={slabMat} receiveShadow />
      <Core b={b} n={floor} full={full} />
      {!rp?.model && plainWalls}
      {full && <mesh geometry={IN.frames} material={frameMat} castShadow />}
      {!full && <mesh geometry={GEO.balconyRails} material={frameMat} castShadow />}
      {balconies && <mesh geometry={GEO.balconyGlass} material={railMat} />}
      {balconies && full && <mesh geometry={GEO.balconyPane} material={paneMat} />}
      {plan.rooms.map((r) => (
        <RoomFloor key={r.id} b={b} room={r} units={units} pi={pi} />
      ))}

      {rp && !rp.model && <RenderedPlanBoard b={b} rp={rp} />}
      {rp?.model && (
        <Suspense fallback={<>{plainWalls}{rp.tour?.plan && <RenderedPlanBoard b={b} rp={rp} />}</>}>
          <ApartmentModel b={b} rp={rp} />
          <WallsAround b={b} pi={pi} slot={selected!.slot} />
        </Suspense>
      )}

      {selected && !rp &&
        plan.furniture
          .filter((f) => selected.rooms.some((r) => r.id === f.room))
          .map((f, i) => <Furniture key={i} b={b} f={f} room={plan.rooms.find((r) => r.id === f.room)} />)}

      {selected && full && <NightLights b={b} unit={selected} />}

      {view === 'room' && <mesh geometry={GEO.slab} material={ceilingMat} position-y={b.spec.wallHeight + 0.2} castShadow />}

    </group>
  )
}
