import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { BUILDINGS } from '../data/building'
import { MAX_DPR } from '../device'
import { useStore } from '../store'
import { bridge } from './bridge'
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
  useFrame(() => {
    bridge.camera = camera
    bridge.width = size.width
    bridge.height = size.height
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
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onPointerMissed={() => setHoverFloor(null)}
    >
      <Environment />
      <Buildings />
      <FloorInterior />
      <Bridge />
      <CameraRig />
    </Canvas>
  )
}
