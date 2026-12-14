import { Html } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useMemo } from 'react'
import { Color, MeshStandardMaterial } from 'three'
import { BUILDING, STATUS_COLOR, floorBaseY } from '../data/building'
import type { Furniture, Room, Unit, UnitType } from '../data/types'
import { buildUnitBoxes, cutBoxes, type Box } from '../geometry/walls'
import { useStore } from '../store'

const W = BUILDING.plateWidth
const D = BUILDING.plateDepth

const ROOM_FLOOR: Record<Room['kind'], string> = {
  living: '#c39a70',
  bedroom: '#b48a63',
  kitchen: '#d9d4cb',
  bath: '#cdd6da',
  hall: '#b89d82',
}
const FURNITURE_COLOR: Record<Furniture['kind'], string> = {
  sofa: '#56606d',
  table: '#7a5a3c',
  bed: '#e6e0d4',
  counter: '#ece8e1',
  tub: '#f4f4f2',
  wardrobe: '#a88866',
}

// shared materials
const wallMat = new MeshStandardMaterial({ color: '#f2efe9', roughness: 0.9 })
const glassMat = new MeshStandardMaterial({ color: '#a9d0e6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25, depthWrite: false })
const slabMat = new MeshStandardMaterial({ color: '#cfc9bf', roughness: 0.9 })
const coreMat = new MeshStandardMaterial({ color: '#8d8a85', roughness: 0.9 })

const CUT_HEIGHT = 1.2 // section cut for the floor overview, like an architectural plan
const boxCache = new Map<string, Box[]>()
function boxesFor(t: UnitType, cut: boolean) {
  const key = `${t.id}:${cut}`
  if (!boxCache.has(key)) {
    const full = buildUnitBoxes(t, BUILDING.wallHeight)
    boxCache.set(key, cut ? cutBoxes(full, CUT_HEIGHT) : full)
  }
  return boxCache.get(key)!
}

/** Group transform that maps unit-local plan coords onto the building (see unitToWorld). */
function unitTransform(u: Unit): { position: [number, number, number]; rotY: number } {
  const { x, y, rot } = u.placement
  if (rot === 0) return { position: [x - W / 2, 0, y - D / 2], rotY: 0 }
  return { position: [x + u.type.width - W / 2, 0, y + u.type.depth - D / 2], rotY: Math.PI }
}

function isClick(e: ThreeEvent<MouseEvent>) {
  return e.delta < 6 // ignore clicks that were really drags
}

function UnitModel({ unit }: { unit: Unit }) {
  const view = useStore((s) => s.view)
  const selectedId = useStore((s) => s.unitId)
  const hoverUnit = useStore((s) => s.hoverUnit)
  const roomsFilter = useStore((s) => s.roomsFilter)
  const { goUnit, goRoom, setHoverUnit } = useStore.getState()

  const selected = selectedId === unit.id
  const focus = view === 'unit' || view === 'room'
  const cut = !(focus && selected)
  const filteredOut = roomsFilter !== null && unit.type.rooms !== roomsFilter
  const { position, rotY } = unitTransform(unit)

  const floorColor = (room: Room) => {
    if (focus) return selected ? ROOM_FLOOR[room.kind] : '#a7a49e'
    const c = new Color(filteredOut ? '#9c9a95' : STATUS_COLOR[unit.status])
    if (hoverUnit === unit.id) c.offsetHSL(0, 0, 0.12)
    return c
  }

  const center: [number, number, number] = [unit.type.width / 2, 3.2, unit.type.depth / 2]

  return (
    <group position={position} rotation-y={rotY}>
      {/* room floors (click target) */}
      {unit.type.plan.map((room) => (
        <mesh
          key={room.id}
          position={[room.x + room.w / 2, 0.03, room.y + room.d / 2]}
          receiveShadow
          onPointerOver={(e) => {
            e.stopPropagation()
            if (view === 'floor') setHoverUnit(unit.id)
          }}
          onPointerOut={() => setHoverUnit(null)}
          onClick={(e) => {
            e.stopPropagation()
            if (!isClick(e)) return
            if (selected && focus) goRoom(room.id)
            else goUnit(unit.id, unit.floor)
          }}
        >
          <boxGeometry args={[room.w, 0.06, room.d]} />
          <meshStandardMaterial color={floorColor(room)} roughness={0.85} />
        </mesh>
      ))}

      {/* walls + window glass */}
      {boxesFor(unit.type, cut).map((b, i) => (
        <mesh key={i} position={[b.x, b.z, b.y]} material={b.kind === 'glass' ? glassMat : wallMat} castShadow={b.kind === 'wall'} receiveShadow>
          <boxGeometry args={[b.sx, b.sz, b.sy]} />
        </mesh>
      ))}

      {/* furniture (only when looking at this unit, keeps the floor view clean) */}
      {selected &&
        unit.type.furniture.map((f, i) => (
          <mesh key={i} position={[f.x + f.w / 2, 0.06 + f.h / 2, f.y + f.d / 2]} castShadow receiveShadow>
            <boxGeometry args={[f.w, f.h, f.d]} />
            <meshStandardMaterial color={FURNITURE_COLOR[f.kind]} roughness={0.8} />
          </mesh>
        ))}

      {/* ceiling when standing inside */}
      {selected && view === 'room' && (
        <mesh position={[unit.type.width / 2, BUILDING.wallHeight + 0.05, unit.type.depth / 2]} castShadow>
          <boxGeometry args={[unit.type.width, 0.1, unit.type.depth]} />
          <meshStandardMaterial color="#f7f5f1" roughness={0.95} />
        </mesh>
      )}

      {/* labels */}
      {view === 'floor' && !filteredOut && (
        <Html position={center} center zIndexRange={[10, 0]}>
          <button className={`unit-badge ${unit.status}`} onClick={() => goUnit(unit.id, unit.floor)}>
            {unit.id}
            <small>{unit.type.rooms} өрөө · {unit.area} м²</small>
          </button>
        </Html>
      )}
      {selected && view === 'unit' &&
        unit.type.plan.map((room) => (
          <Html key={room.id} position={[room.x + room.w / 2, 1.2, room.y + room.d / 2]} center zIndexRange={[10, 0]}>
            <button className="room-label" onClick={() => goRoom(room.id)}>
              {room.name}
              <small>{(room.w * room.d).toFixed(1)} м²</small>
            </button>
          </Html>
        ))}
    </group>
  )
}

export function FloorInterior() {
  const floor = useStore((s) => s.floor)
  const view = useStore((s) => s.view)
  const units = useMemo(() => BUILDING.floors.find((f) => f.number === floor)?.units ?? [], [floor])
  if (floor === null || view === 'building') return null

  const base = floorBaseY(floor)
  const H = BUILDING.floorHeight
  return (
    <group position-y={base}>
      <mesh position-y={-0.1} material={slabMat} receiveShadow>
        <boxGeometry args={[W + 0.3, 0.2, D + 0.3]} />
      </mesh>
      {/* corridor floor */}
      <mesh position={[0, 0.02, BUILDING.corridor.y + BUILDING.corridor.d / 2 - D / 2]} receiveShadow>
        <boxGeometry args={[W, 0.04, BUILDING.corridor.d]} />
        <meshStandardMaterial color="#d6d0c6" />
      </mesh>
      {/* lift + stair core */}
      <mesh position={[BUILDING.core.x + BUILDING.core.w / 2 - W / 2, H / 2, BUILDING.core.y + BUILDING.core.d / 2 - D / 2]} material={coreMat} castShadow receiveShadow>
        <boxGeometry args={[BUILDING.core.w, H, BUILDING.core.d]} />
      </mesh>
      {units.map((u) => (
        <UnitModel key={u.id} unit={u} />
      ))}
    </group>
  )
}
