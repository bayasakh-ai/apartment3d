import { Canvas } from '@react-three/fiber'
import { MAX_DPR } from '../device'
import { useStore } from '../store'
import { BuildingExterior } from './BuildingExterior'
import { CameraRig } from './CameraRig'
import { Environment } from './Environment'
import { FloorInterior } from './FloorInterior'

export default function Scene() {
  const setHoverFloor = useStore((s) => s.setHoverFloor)
  return (
    <Canvas
      shadows
      dpr={[1, MAX_DPR]}
      camera={{ position: [38, 27, -62], fov: 42, near: 0.05, far: 2000 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      onPointerMissed={() => setHoverFloor(null)}
    >
      <Environment />
      <BuildingExterior />
      <FloorInterior />
      <CameraRig />
    </Canvas>
  )
}
