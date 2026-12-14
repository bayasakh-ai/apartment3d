import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Color, Group, MeshStandardMaterial } from 'three'
import { FLOORS, SPEC, floorBaseY } from '../data/building'
import { useStore } from '../store'
import { GEO } from './geoms'
import { sunState } from './sun'

const LIFT = 10

function FloorShell({ n, hasUnits }: { n: number; hasUnits: boolean }) {
  const group = useRef<Group>(null)
  const base = floorBaseY(n)
  const lobby = !hasUnits

  // own materials per floor so each floor can fade independently
  const mats = useMemo(
    () => ({
      wall: new MeshStandardMaterial({ color: '#e9e4da', roughness: 0.85, transparent: true }),
      slab: new MeshStandardMaterial({ color: '#cfc8bb', roughness: 0.9, transparent: true }),
      glass: new MeshStandardMaterial({
        color: lobby ? '#5f7f92' : '#7fa3b8',
        roughness: 0.08,
        metalness: 0.6,
        transparent: true,
        opacity: 0.92,
        emissive: new Color('#ffc983'),
        emissiveIntensity: 0,
      }),
    }),
    [lobby],
  )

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
    mats.glass.opacity = 0.92 * cur
    mats.wall.depthWrite = cur > 0.98
    g.visible = cur > 0.02

    const night = sunState(hour, season).night
    const hovered = hoverFloor === n && view === 'building'
    mats.glass.emissive.set(hovered ? '#7fe0b0' : '#ffc983')
    mats.glass.emissiveIntensity = hovered ? 0.9 : night * (lobby ? 0.9 : 0.55)
    mats.wall.emissive.set(hovered ? '#3f8f6a' : '#000000')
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
        <meshStandardMaterial color="#d8d1c4" roughness={0.8} />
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
