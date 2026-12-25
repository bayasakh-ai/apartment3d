import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, CanvasTexture, Color, ExtrudeGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, Vector2, type BufferGeometry, type Material } from 'three'
import type { BuildingData } from '../data/building'
import SIGN from '../data/real/sign.json'
import { useStore } from '../store'
import { PANE, facadeMaterials, lightLeds } from './facade'
import { geoOf, signSpots, variantOf } from './geoms'
import { PARAPET, type FacadeVariant } from '../plan/facade'
import { dirtyShadows } from './frame'
import { sunState } from './sun'

const LIFT = 10

// ---------- the building being explored: every floor is its own group so floors can lift and fade ----------

function FloorShell({ b, n, hasUnits }: { b: BuildingData; n: number; hasUnits: boolean }) {
  const group = useRef<Group>(null)
  const geo = geoOf(b, b.planIndexOf(n), variantOf(b, n, !hasUnits))
  const base = b.floorBaseY(n)
  const lobby = !hasUnits
  // not every floor has its lights on to the same degree at night
  const lit = 0.45 + (0.55 * (((n * 2654435761) >>> 0) % 1000)) / 1000

  const style = useStore((s) => s.facadeStyle)
  const color = useStore((s) => s.facadeColor)
  const balconies = useStore((s) => s.balconies) && !lobby
  // own materials per floor so each floor can fade independently
  const mats = useMemo(() => facadeMaterials(style, color, lobby, b.spec.use), [style, color, lobby, b])
  useEffect(() => () => Object.values(mats).forEach((m) => typeof m === 'object' && m.dispose()), [mats])

  useFrame((state, dt) => {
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

    if (Math.abs(base + targetLift - g.position.y) > 0.005 || Math.abs(targetOpacity - mats.wall.opacity) > 0.004) {
      state.invalidate()
      dirtyShadows(2)
    }
    const cur = mats.wall.opacity + (targetOpacity - mats.wall.opacity) * k
    mats.wall.opacity = cur
    mats.slab.opacity = cur
    mats.glass.opacity = 0.95 * cur
    mats.frame.opacity = cur
    mats.balcony.opacity = cur
    mats.railGlass.opacity = cur
    mats.pane.opacity = PANE * cur
    mats.dark.opacity = cur
    mats.wall.depthWrite = cur > 0.98
    g.visible = cur > 0.02

    const night = sunState(hour, season).night
    lightLeds(mats, night, cur)
    const hovered = hoverFloor === n && view === 'building'
    mats.glass.emissive.set(hovered ? '#7fe0b0' : '#ffae52')
    mats.glass.emissiveIntensity = hovered ? 0.9 : night * (lobby ? 1.1 : 0.7 + 0.3 * lit)
    mats.wall.emissive.set(hovered ? '#3f8f6a' : '#000000')
    mats.wall.emissiveIntensity = hovered ? 0.6 : 1
  })

  const { goFloor, setHoverFloor } = useStore.getState()

  return (
    <group
      ref={group}
      position-y={base}
      // floors are picked from outside only in the building view; once a floor is open, clicks
      // must reach the apartments inside, so the outside walls let them through
      onPointerOver={(e) => {
        if (useStore.getState().view !== 'building') return
        e.stopPropagation()
        if (hasUnits) setHoverFloor(n)
      }}
      onPointerOut={() => setHoverFloor(null)}
      onClick={(e) => {
        if (useStore.getState().view !== 'building') return
        e.stopPropagation()
        if (hasUnits && e.delta < 6) goFloor(n)
      }}
    >
      <mesh geometry={geo.slab} material={mats.slab} castShadow receiveShadow />
      {mats.bands && <mesh geometry={geo.bands} material={mats.slab} castShadow receiveShadow />}
      <mesh geometry={geo.dark} material={mats.dark} castShadow receiveShadow />
      <mesh geometry={geo.leds} material={mats.led} />
      <mesh geometry={geo.glow} material={mats.glow} />
      <mesh geometry={geo.facade} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={geo.glassFull} material={mats.glass} />
      <mesh geometry={geo.frames} material={mats.frame} castShadow />
      {balconies && (
        <>
          <mesh geometry={geo.balconyRails} material={mats.frame} castShadow />
          <mesh geometry={geo.balconyGlass} material={mats.railGlass} />
          <mesh geometry={geo.balconyPane} material={mats.pane} renderOrder={1} />
        </>
      )}
    </group>
  )
}

/** The project's name in lit gold letters on the roof edge. The letters turn to the side they are seen from. */
function RoofSign({ b }: { b: BuildingData }) {
  const face = useMemo(() => new MeshBasicMaterial({ toneMapped: false, name: 'sign' }), [])
  const body = useMemo(() => new MeshStandardMaterial({ color: '#3a2106', roughness: 0.5, metalness: 0.3, name: 'signBody' }), [])
  const steel = useMemo(() => new MeshStandardMaterial({ color: '#38322e', roughness: 0.5, metalness: 0.4, name: 'frame' }), [])
  const halo = useMemo(() => new MeshBasicMaterial({ map: haloTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, name: 'halo' }), [])
  useEffect(() => () => { halo.map?.dispose(); for (const m of [face, body, steel, halo]) m.dispose() }, [face, body, steel, halo])
  const hour = useStore((s) => s.hour)
  const season = useStore((s) => s.season)
  const night = useMemo(() => sunState(hour, season).night, [hour, season])
  useMemo(() => {
    face.color.set('#ffcf14').lerp(new Color('#ffe57a'), night)
    halo.color.set('#ffb347').multiplyScalar(night * 0.16)
  }, [face, halo, night])
  const letters = useMemo(signLetters, [])
  const spots = useMemo(() => signSpots(b), [b])
  const turning = useRef<(Group | null)[]>([])
  useFrame(({ camera }) => {
    spots.forEach((s, i) => {
      const g = turning.current[i]
      if (g) g.rotation.y = (camera.position.x - s.x) * Math.sin(s.turn) + (camera.position.z - s.z) * Math.cos(s.turn) < 0 ? Math.PI : 0
    })
  })
  return (
    <>
      {spots.map((s, i) => {
        const h = s.w / SIGN.width
        return (
          <group key={i} position={[s.x, PARAPET + 0.45, s.z]} rotation-y={s.turn}>
            <group ref={(g) => { turning.current[i] = g }}>
              <mesh geometry={letters.body} material={body} scale={h} castShadow />
              <mesh geometry={letters.face} material={face} scale={h} />
              {night > 0.05 && <mesh material={halo} position={[0, (h * SIGN.height) / 2, -0.5]} raycast={() => null} renderOrder={4}><planeGeometry args={[s.w * 1.22, h * SIGN.height * 1.9]} /></mesh>}
            </group>
            {/* two rails carry the rows, on posts from the roof */}
            {[-0.06, h * SIGN.rail].map((y) => <mesh key={y} material={steel} position-y={y}><boxGeometry args={[s.w * 0.92, 0.1, 0.12]} /></mesh>)}
            {[-0.42, -0.14, 0.14, 0.42].map((x) => (
              <mesh key={x} material={steel} position={[x * s.w, (h * SIGN.rail - 0.5) / 2, 0]}><boxGeometry args={[0.12, h * SIGN.rail + 0.5, 0.12]} /></mesh>
            ))}
          </group>
        )
      })}
    </>
  )
}

/** Letters one unit high: a bright face, and behind it a wider dark body that outlines it against a pale roof. */
let cachedLetters: { face: BufferGeometry; body: BufferGeometry } | null = null
function signLetters() {
  if (cachedLetters) return cachedLetters
  const shapes = (list: number[][][][]) =>
    list.map(([outer, ...holes]) => {
      const pts = (loop: number[][]) => loop.map(([x, y]) => new Vector2(x, y))
      const s = new Shape(pts(outer))
      s.holes = holes.map((h) => new Path(pts(h)))
      return s
    })
  const face = new ExtrudeGeometry(shapes(SIGN.face), { depth: 0.02, bevelEnabled: false }).translate(0, 0, 0.06)
  const body = new ExtrudeGeometry(shapes(SIGN.body), { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.06)
  return (cachedLetters = { face, body })
}

/** a soft light behind the letters at night */
function haloTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 256, 128)
  g.filter = 'blur(14px)'
  g.fillStyle = '#fff'
  g.fillRect(32, 38, 192, 52)
  return new CanvasTexture(c)
}

const roofMat = { color: '#9c968c', roughness: 0.85 }

function Roof({ b }: { b: BuildingData }) {
  const group = useRef<Group>(null)
  const top = b.spec.floors
  const style = useStore((s) => s.facadeStyle)
  const color = useStore((s) => s.facadeColor)
  const mats = useMemo(() => facadeMaterials(style, color, false, b.spec.use), [style, color, b])
  useEffect(() => () => Object.values(mats).forEach((m) => typeof m === 'object' && m.dispose()), [mats])
  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    const { view, floor } = useStore.getState()
    const cut = floor !== null && (view === 'floor' || view === 'unit')
    const target = b.floorBaseY(top + 1) + (cut ? LIFT + (top - (floor ?? 0) + 1) * 1.2 : 0)
    if (Math.abs(target - g.position.y) > 0.005) {
      state.invalidate()
      dirtyShadows(2)
    }
    g.position.y += (target - g.position.y) * (1 - Math.pow(0.0015, dt))
    g.visible = !cut
  })
  return (
    <group ref={group} position-y={b.floorBaseY(top + 1)}>
      <mesh geometry={geoOf(b, b.planIndexOf(top)).roof} castShadow receiveShadow>
        <meshStandardMaterial {...roofMat} />
      </mesh>
      <mesh geometry={geoOf(b, b.planIndexOf(top)).crown} material={mats.wall} castShadow receiveShadow />
      {b.spec.sign && <RoofSign b={b} />}
    </group>
  )
}

export function BuildingExterior({ b }: { b: BuildingData }) {
  return (
    <group>
      {b.floors.map((f) => (
        <FloorShell key={f.number} b={b} n={f.number} hasUnits={f.units.length > 0} />
      ))}
      <Roof b={b} />
    </group>
  )
}

// ---------- every other building: one instanced mesh per part (a few draw calls per building) ----------

function Stack({ geometry, material, floors, b, shadow }: { geometry: BufferGeometry; material: Material; floors: number[]; b: BuildingData; shadow?: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const mat = new Matrix4()
    floors.forEach((n, i) => m.setMatrixAt(i, mat.makeTranslation(0, b.floorBaseY(n), 0)))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [floors, b])
  if (!floors.length) return null
  return <instancedMesh ref={ref} args={[geometry, material, floors.length]} castShadow={shadow} receiveShadow={shadow} />
}

export function StaticBuilding({ b, clickable }: { b: BuildingData; clickable: boolean }) {
  const style = useStore((s) => s.facadeStyle)
  const color = useStore((s) => s.facadeColor)
  const balconies = useStore((s) => s.balconies)
  const mats = useMemo(() => facadeMaterials(style, color, false, b.spec.use), [style, color, b])
  const lobbyMats = useMemo(() => facadeMaterials(style, color, true, b.spec.use), [style, color, b])
  useEffect(() => () => [...Object.values(mats), ...Object.values(lobbyMats)].forEach((m) => typeof m === 'object' && m.dispose()), [mats, lobbyMats])

  // floors that share a plan and a look are drawn together as instances
  const groups = useMemo(() => {
    const g = new Map<string, { pi: number; lobby: boolean; v: FacadeVariant; floors: number[] }>()
    for (const f of b.floors) {
      const lobby = !f.units.length
      const v = variantOf(b, f.number, lobby)
      const k = `${f.plan}:${lobby}:${v}`
      if (!g.has(k)) g.set(k, { pi: f.plan, lobby, v, floors: [] })
      g.get(k)!.floors.push(f.number)
    }
    return [...g.values()]
  }, [b])

  useFrame(() => {
    const { hour, season, hoverBuilding, view } = useStore.getState()
    const night = sunState(hour, season).night
    const hovered = hoverBuilding === b.id && view === 'site'
    for (const m of [mats, lobbyMats]) {
      lightLeds(m, night)
      m.glass.emissive.set(hovered ? '#7fe0b0' : '#ffae52')
      m.glass.emissiveIntensity = hovered ? 0.8 : night * 0.9
      m.wall.emissive.set(hovered ? '#3f8f6a' : '#000000')
      m.wall.emissiveIntensity = hovered ? 0.45 : 1
    }
  })

  const { goBuilding, setHoverBuilding } = useStore.getState()
  const top = b.spec.floors
  return (
    <group
      onPointerOver={(e) => {
        if (!clickable) return
        e.stopPropagation()
        setHoverBuilding(b.id)
      }}
      onPointerOut={() => clickable && setHoverBuilding(null)}
      onClick={(e) => {
        if (!clickable || e.delta > 6) return
        e.stopPropagation()
        goBuilding(b.id)
      }}
    >
      {groups.map(({ pi, lobby, v, floors }) => {
        const geo = geoOf(b, pi, v)
        const m = lobby ? lobbyMats : mats
        return (
          <group key={`${pi}:${lobby}:${v}`}>
            <Stack b={b} floors={floors} geometry={geo.slab} material={m.slab} shadow />
            {m.bands && <Stack b={b} floors={floors} geometry={geo.bands} material={m.slab} shadow />}
            <Stack b={b} floors={floors} geometry={geo.dark} material={m.dark} shadow />
            <Stack b={b} floors={floors} geometry={geo.leds} material={m.led} />
            <Stack b={b} floors={floors} geometry={geo.glow} material={m.glow} />
            <Stack b={b} floors={floors} geometry={geo.facade} material={m.wall} shadow />
            <Stack b={b} floors={floors} geometry={geo.glassFull} material={m.glass} />
            <Stack b={b} floors={floors} geometry={geo.frames} material={m.frame} />
            {balconies && !lobby && (
              <>
                <Stack b={b} floors={floors} geometry={geo.balconyRails} material={m.frame} />
                <Stack b={b} floors={floors} geometry={geo.balconyGlass} material={m.railGlass} />
                <Stack b={b} floors={floors} geometry={geo.balconyPane} material={m.pane} />
              </>
            )}
          </group>
        )
      })}
      <mesh geometry={geoOf(b, b.planIndexOf(top)).crown} material={mats.wall} position-y={b.floorBaseY(top + 1)} castShadow receiveShadow />
      {b.spec.sign && <group position-y={b.floorBaseY(top + 1)}><RoofSign b={b} /></group>}
      <mesh geometry={geoOf(b, b.planIndexOf(top)).roof} position-y={b.floorBaseY(top + 1)} castShadow receiveShadow>
        <meshStandardMaterial {...roofMat} />
      </mesh>
    </group>
  )
}
