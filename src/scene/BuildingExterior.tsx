import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group } from 'three'
import { FLOORS, SPEC, floorBaseY } from '../data/building'
import { useStore } from '../store'
import { facadeMaterials } from './facade'
import { GEO } from './geoms'
import { sunState } from './sun'

const LIFT = 10

function FloorShell({ n, hasUnits }: { n: number; hasUnits: boolean }) {
  const group = useRef<Group>(null)
  const base = floorBaseY(n)
  const lobby = !hasUnits
  // not every floor has its lights on to the same degree at night
  const lit = 0.45 + 0.55 * (((n * 2654435761) >>> 0) % 1000) / 1000

  const style = useStore((s) => s.facadeStyle)
  const color = useStore((s) => s.facadeColor)
  const balconies = useStore((s) => s.balconies) && !lobby
  // own materials per floor so each floor can fade independently
  const mats = useMemo(() => facadeMaterials(style, color, lobby), [style, color, lobby])
  useEffect(() => () => Object.values(mats).forEach((m) => typeof m === 'object' && m.dispose()), [mats])

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const { view, floor, hoverFloor, hour, season } = useStore.getState()
    const cut = floor !== null && (view === 'floor' || view === 'unit')
    const isSelected = floor === n && view !== 'building'
    const above = cut && floor !== null && n > floor

    const targetLift = above ? LIFT + (n - (floor ?? 0)) * 1.2 : 0
    const targetOpacity = isSelected || above ? 0 : 1
    const k = 1 - Math.pow(0.0015, dt)
    g.position.y += (base + targetLift - g.position.y) * k

    const cur = mats.wall.opacity + (targetOpacity - mats.wall.opacity) * k
    mats.wall.opacity = cur
    mats.slab.opacity = cur
    mats.glass.opacity = 0.95 * cur
    mats.frame.opacity = cur
    mats.balcony.opacity = cur
    mats.railGlass.opacity = 0.35 * cur
    mats.wall.depthWrite = cur > 0.98
    g.visible = cur > 0.02

    const night = sunState(hour, season).night
    const hovered = hoverFloor === n && view === 'building'
    mats.glass.emissive.set(hovered ? '#7fe0b0' : '#ffc983')
    mats.glass.emissiveIntensity = hovered ? 0.9 : night * (lobby ? 0.9 : 0.6 * lit)
    mats.wall.emissive.set(hovered ? '#3f8f6a' : '#000000')
    mats.wall.emissiveIntensity = hovered ? 0.6 : 1
  })

  const { goFloor, setHoverFloor } = useStore.getState()

  return (
    <group
      ref={group}
      position-y={base}
      onPointerOver={(e) => {
        e.stopPropagation()
        if (hasUnits) setHoverFloor(n)
      }}
      onPointerOut={() => setHoverFloor(null)}
      onClick={(e) => {
        e.stopPropagation()
        if (hasUnits && e.delta < 6) goFloor(n)
      }}
    >
      <mesh geometry={GEO.slab} material={mats.slab} castShadow receiveShadow />
      <mesh geometry={GEO.facade} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={GEO.glassFull} material={mats.glass} />
      <mesh geometry={GEO.frames} material={mats.frame} castShadow />
      {balconies && (
        <>
          <mesh geometry={GEO.balconySlabs} material={mats.balcony} castShadow receiveShadow />
          <mesh geometry={GEO.balconyRails} material={mats.frame} castShadow />
          <mesh geometry={GEO.balconyGlass} material={mats.railGlass} />
        </>
      )}
    </group>
  )
}

function Roof() {
  const group = useRef<Group>(null)
  const top = SPEC.floors
  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const { view, floor } = useStore.getState()
    const cut = floor !== null && (view === 'floor' || view === 'unit')
    const target = floorBaseY(top + 1) + (cut ? LIFT + (top - (floor ?? 0) + 1) * 1.2 : 0)
    g.position.y += (target - g.position.y) * (1 - Math.pow(0.0015, dt))
    g.visible = !cut
  })
  return (
    <group ref={group} position-y={floorBaseY(top + 1)}>
      <mesh geometry={GEO.slab} position-y={0.2} castShadow receiveShadow>
        <meshStandardMaterial color="#9c968c" roughness={0.85} />
      </mesh>
    </group>
  )
}

export function BuildingExterior() {
  return (
    <group>
      {FLOORS.map((f) => (
        <FloorShell key={f.number} n={f.number} hasUnits={f.units.length > 0} />
      ))}
      <Roof />
    </group>
  )
}
