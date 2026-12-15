import type { ThreeEvent } from '@react-three/fiber'
import { Color, MeshStandardMaterial } from 'three'
import { STATUS_COLOR, type BuildingData, type Unit } from '../data/building'
import type { PlanFurniture, PlanRoom, RoomKind } from '../plan/types'
import { useBuilding, useStore } from '../store'
import { sunState } from './sun'
import { geoOf, interiorOf, roomFloorGeometry } from './geoms'

const ROOM_FLOOR: Record<RoomKind, string> = {
  living: '#c39a70',
  bedroom: '#b48a63',
  kitchen: '#d9d4cb',
  bath: '#cdd6da',
  hall: '#b89d82',
  corridor: '#d6d0c6',
  other: '#c8bfb2',
}
const FURNITURE_COLOR: Record<PlanFurniture['kind'], string> = {
  sofa: '#56606d',
  table: '#7a5a3c',
  bed: '#e6e0d4',
  counter: '#ece8e1',
  tub: '#f4f4f2',
  wardrobe: '#a88866',
  tv: '#2b2f35',
  rug: '#8b7d6b',
}

const wallMat = new MeshStandardMaterial({ color: '#f2efe9', roughness: 0.9 })
const glassMat = new MeshStandardMaterial({ color: '#a9d0e6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25, depthWrite: false })
const slabMat = new MeshStandardMaterial({ color: '#cfc9bf', roughness: 0.9 })
const ceilingMat = new MeshStandardMaterial({ color: '#f7f5f1', roughness: 0.95 })
const frameMat = new MeshStandardMaterial({ color: '#2b3035', metalness: 0.6, roughness: 0.35 })
const balconyMat = new MeshStandardMaterial({ color: '#d8d3ca', roughness: 0.8 })
const railGlassMat = new MeshStandardMaterial({ color: '#cfe6f2', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false })

const isClick = (e: ThreeEvent<MouseEvent>) => e.delta < 6 // ignore clicks that were really drags

function RoomFloor({ b, room, units }: { b: BuildingData; room: PlanRoom; units: Unit[] }) {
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

  let color: string | Color = ROOM_FLOOR[room.kind]
  if (focus) color = selected ? ROOM_FLOOR[room.kind] : unit ? '#a7a49e' : '#bdb8b0'
  else if (unit) {
    const c = new Color(filteredOut ? '#9c9a95' : STATUS_COLOR[unit.status])
    if (hoverUnit === unit.id) c.offsetHSL(0, 0, 0.12)
    color = c
  }

  return (
    <mesh
      geometry={roomFloorGeometry(b, room.id)}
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
      <meshStandardMaterial color={color} roughness={0.85} />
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

function Furniture({ b, f }: { b: BuildingData; f: PlanFurniture }) {
  const [x, z] = b.toWorld((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2)
  return (
    <mesh position={[x, 0.05 + f.h / 2, z]} castShadow receiveShadow>
      <boxGeometry args={[f.x1 - f.x0, f.h, f.y1 - f.y0]} />
      <meshStandardMaterial color={FURNITURE_COLOR[f.kind]} roughness={0.8} />
    </mesh>
  )
}

export function FloorInterior() {
  const floor = useStore((s) => s.floor)
  const view = useStore((s) => s.view)
  const unitId = useStore((s) => s.unitId)
  const b = useBuilding()
  if (floor === null || view === 'building' || view === 'site') return null

  const GEO = geoOf(b)
  const IN = interiorOf(b)
  const units = b.floors.find((f) => f.number === floor)?.units ?? []
  const selected = units.find((u) => u.id === unitId)
  const full = view === 'unit' || view === 'room'
  const balconies = useStore.getState().balconies && units.length > 0

  return (
    <group position-y={b.floorBaseY(floor)}>
      <mesh geometry={GEO.slab} material={slabMat} receiveShadow />
      <mesh geometry={full ? IN.wallsFull : IN.wallsCut} material={wallMat} castShadow receiveShadow />
      <mesh geometry={full ? IN.glassFull : IN.glassCut} material={glassMat} />
      {full && <mesh geometry={GEO.frames} material={frameMat} castShadow />}
      {balconies && (
        <>
          <mesh geometry={GEO.balconySlabs} material={balconyMat} castShadow receiveShadow />
          <mesh geometry={GEO.balconyRails} material={frameMat} />
          <mesh geometry={GEO.balconyGlass} material={railGlassMat} />
        </>
      )}
      {b.plan.rooms.map((r) => (
        <RoomFloor key={r.id} b={b} room={r} units={units} />
      ))}

      {selected &&
        b.plan.furniture
          .filter((f) => selected.rooms.some((r) => r.id === f.room))
          .map((f, i) => <Furniture key={i} b={b} f={f} />)}

      {selected && full && <NightLights b={b} unit={selected} />}

      {view === 'room' && <mesh geometry={GEO.slab} material={ceilingMat} position-y={b.spec.wallHeight + 0.2} castShadow />}

    </group>
  )
}
