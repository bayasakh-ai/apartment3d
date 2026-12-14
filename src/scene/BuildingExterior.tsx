import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, Group, InstancedMesh, MeshStandardMaterial, Object3D } from 'three'
import { BUILDING, floorBaseY } from '../data/building'
import { useStore } from '../store'
import { sunState } from './sun'

const W = BUILDING.plateWidth
const D = BUILDING.plateDepth
const H = BUILDING.floorHeight
const SPANDREL = 0.9
const MULLION_STEP = 2

function mullionPositions() {
  const pts: [number, number, number][] = [] // x, z, rotY
  for (let x = -W / 2; x <= W / 2 + 1e-6; x += MULLION_STEP) {
    pts.push([x, -D / 2 - 0.06, 0], [x, D / 2 + 0.06, 0])
  }
  for (let z = -D / 2 + MULLION_STEP; z < D / 2 - 1e-6; z += MULLION_STEP) {
    pts.push([-W / 2 - 0.06, z, 0], [W / 2 + 0.06, z, 0])
  }
  return pts
}
const MULLIONS = mullionPositions()

function FloorShell({ n }: { n: number }) {
  const group = useRef<Group>(null)
  const mullions = useRef<InstancedMesh>(null)
  const base = floorBaseY(n)
  const lobby = n === 1

  // own materials per floor so each floor can fade independently
  const mats = useMemo(
    () => ({
      spandrel: new MeshStandardMaterial({ color: '#e4ded3', roughness: 0.8, transparent: true }),
      glass: new MeshStandardMaterial({
        color: lobby ? '#5f7f92' : '#7fa3b8',
        roughness: 0.08,
        metalness: 0.6,
        transparent: true,
        opacity: 0.92,
        emissive: new Color('#ffc983'),
        emissiveIntensity: 0,
      }),
      mullion: new MeshStandardMaterial({ color: '#3b3f44', roughness: 0.5, metalness: 0.4, transparent: true }),
    }),
    [lobby],
  )

  useLayoutEffect(() => {
    const m = mullions.current
    if (!m) return
    const o = new Object3D()
    const glassH = H - SPANDREL
    MULLIONS.forEach(([x, z], i) => {
      o.position.set(x, SPANDREL + glassH / 2, z)
      o.scale.set(1, 1, 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }, [])

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const { view, floor, hoverFloor, hour } = useStore.getState()
    const cut = floor !== null && (view === 'floor' || view === 'unit')
    const isSelected = floor === n && view !== 'building'
    const above = cut && floor !== null && n > floor

    const targetLift = above ? 10 + (n - (floor ?? 0)) * 1.2 : 0
    const targetOpacity = isSelected ? 0 : above ? 0 : 1
    const k = 1 - Math.pow(0.0015, dt)
    g.position.y += (base + targetLift - g.position.y) * k

    const cur = mats.spandrel.opacity + (targetOpacity - mats.spandrel.opacity) * k
    mats.spandrel.opacity = cur
    mats.mullion.opacity = cur
    mats.glass.opacity = 0.92 * cur
    mats.spandrel.depthWrite = cur > 0.98
    g.visible = cur > 0.02

    const night = sunState(hour).night
    const hovered = hoverFloor === n && view === 'building'
    mats.glass.emissive.set(hovered ? '#7fe0b0' : '#ffc983')
    mats.glass.emissiveIntensity = hovered ? 0.9 : night * (lobby ? 0.9 : 0.55)
  })

  const { goFloor, setHoverFloor } = useStore.getState()

  return (
    <group
      ref={group}
      position-y={base}
      onPointerOver={(e) => {
        e.stopPropagation()
        if (n > 1) setHoverFloor(n)
      }}
      onPointerOut={() => setHoverFloor(null)}
      onClick={(e) => {
        e.stopPropagation()
        if (n > 1) goFloor(n)
      }}
    >
      <mesh position-y={SPANDREL / 2} material={mats.spandrel} castShadow receiveShadow>
        <boxGeometry args={[W + 0.1, SPANDREL, D + 0.1]} />
      </mesh>
      <mesh position-y={SPANDREL + (H - SPANDREL) / 2} material={mats.glass} castShadow>
        <boxGeometry args={[W, H - SPANDREL, D]} />
      </mesh>
      <instancedMesh ref={mullions} args={[undefined, undefined, MULLIONS.length]} material={mats.mullion} castShadow>
        <boxGeometry args={[0.08, H - SPANDREL, 0.08]} />
      </instancedMesh>
    </group>
  )
}

function Roof() {
  const group = useRef<Group>(null)
  const top = BUILDING.floors.length
  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const { view, floor } = useStore.getState()
    const cut = floor !== null && (view === 'floor' || view === 'unit')
    const target = floorBaseY(top + 1) + (cut ? 10 + (top - (floor ?? 0) + 1) * 1.2 : 0)
    g.position.y += (target - g.position.y) * (1 - Math.pow(0.0015, dt))
    g.visible = !cut
  })
  return (
    <group ref={group} position-y={floorBaseY(top + 1)}>
      <mesh position-y={0.3} castShadow receiveShadow>
        <boxGeometry args={[W + 0.4, 0.6, D + 0.4]} />
        <meshStandardMaterial color="#d8d1c4" roughness={0.8} />
      </mesh>
      <mesh position={[4, 1.6, 2]} castShadow>
        <boxGeometry args={[6, 2.2, 4]} />
        <meshStandardMaterial color="#bdb5a8" roughness={0.8} />
      </mesh>
    </group>
  )
}

export function BuildingExterior() {
  return (
    <group>
      {BUILDING.floors.map((f) => (
        <FloorShell key={f.number} n={f.number} />
      ))}
      <Roof />
    </group>
  )
}
