import { AgXToneMapping } from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Raycaster, Vector2, type Object3D } from 'three'
import { BUILDINGS } from '../data/building'
import { MAX_DPR } from '../device'
import { useStore } from '../store'
import { useEffect } from 'react'
import { bridge } from './bridge'
import { dirtyShadows, frame } from './frame'
import { BuildingExterior, StaticBuilding } from './BuildingExterior'
import { CameraRig } from './CameraRig'
import { Environment } from './Environment'
import { FloorInterior } from './FloorInterior'

/** The building being explored is fully interactive; the rest of the хотхон is drawn cheaply. */
function Buildings() {
  const view = useStore((s) => s.view)
  const id = useStore((s) => s.buildingId)
  return (
    <>
      {BUILDINGS.map((b) =>
        view !== 'site' && b.id === id ? <BuildingExterior key={b.id} b={b} /> : <StaticBuilding key={b.id} b={b} clickable={view === 'site' || view === 'building'} />,
      )}
    </>
  )
}

/** Shares the camera with the DOM label layer. */
function Bridge() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const controls = useThree((s) => s.controls)
  const invalidate = useThree((s) => s.invalidate)
  // ?perf in the address shows render stats in the console
  if (import.meta.env.DEV || location.search.includes('perf')) Object.assign(window, {
      __gl: gl,
      __scene: scene,
      __controls: controls,
      __invalidate: invalidate,
      // ?perf: what is under a screen point (debugging clicks)
      __pick: (x: number, y: number) => {
        const r = gl.domElement.getBoundingClientRect()
        const ray = new Raycaster()
        ray.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera)
        return ray.intersectObjects(scene.children, true).slice(0, 6).map((h) => {
          const chain: string[] = []
          for (let o: Object3D | null = h.object; o; o = o.parent) chain.push(o.type + ((o as unknown as { __r3f?: { handlers?: object } }).__r3f?.handlers && Object.keys((o as unknown as { __r3f: { handlers: object } }).__r3f.handlers).length ? '*' : ''))
          return `${h.distance.toFixed(1)} y=${h.point.y.toFixed(2)} vis=${h.object.visible} ${chain.slice(0, 4).join('<')}`
        })
      },
    })
  useFrame(() => {
    bridge.camera = camera
    bridge.width = size.width
    bridge.height = size.height
  })
  return null
}

/** Render on demand: any store change asks for a frame; shadows refresh only when needed. */
function Demand() {
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    dirtyShadows(6)
    invalidate()
    return useStore.subscribe((s, prev) => {
      // hovering only changes colours, which do not change shadows
      if (s.hoverFloor === prev.hoverFloor && s.hoverBuilding === prev.hoverBuilding) dirtyShadows()
      invalidate()
    })
  }, [gl, invalidate])
  useFrame((state) => {
    if (frame.shadowFrames > 0) {
      gl.shadowMap.needsUpdate = true
      frame.shadowFrames--
      state.invalidate()
    }
  })
  return null
}

export default function Scene() {
  const setHoverFloor = useStore((s) => s.setHoverFloor)
  const { quality, shadows } = useStore((s) => s.settings)
  const dpr: [number, number] = quality === 'low' ? [1, 1] : quality === 'high' ? [1, 2] : [1, MAX_DPR]
  return (
    <Canvas
      // a new canvas when quality changes: shadow and resolution settings apply at creation
      key={`${quality}-${shadows}`}
      shadows={shadows}
      dpr={dpr}
      camera={{ position: [60, 90, 120], fov: 42, near: 0.05, far: 3000 }}
      frameloop="demand"
      // the same film look as the Blender pictures around the buildings
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: AgXToneMapping, toneMappingExposure: 1.5 }}
      onCreated={({ clock }) => {
        // after an idle pause the first frame's delta would be seconds long and make animations jump
        const get = clock.getDelta.bind(clock)
        clock.getDelta = () => Math.min(get(), 0.1)
      }}
      onPointerMissed={() => setHoverFloor(null)}
    >
      <Environment />
      <Buildings />
      <FloorInterior />
      <Bridge />
      <Demand />
      <CameraRig />
    </Canvas>
  )
}
