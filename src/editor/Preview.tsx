import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useMemo } from 'react'
import type { UnitType } from '../data/types'
import { buildUnitBoxes } from '../geometry/walls'

const FLOOR: Record<string, string> = { living: '#c39a70', bedroom: '#b48a63', kitchen: '#d9d4cb', bath: '#cdd6da', hall: '#b89d82' }

/** Live 3D preview of the unit being traced, built with the same wall generator as the viewer. */
export function Preview({ unit }: { unit: UnitType | null }) {
  const boxes = useMemo(() => (unit ? buildUnitBoxes(unit, 2.8) : []), [unit])
  const size = unit ? Math.max(unit.width, unit.depth) : 10
  return (
    <Canvas camera={{ position: [size * 0.6, size * 0.9, -size * 0.9], fov: 40 }} shadows dpr={[1, 2]}>
      <color attach="background" args={['#1d2025']} />
      <hemisphereLight args={['#ffffff', '#555555', 0.9]} />
      <directionalLight position={[8, 14, -10]} intensity={1.6} castShadow />
      {unit && (
        <group position={[-unit.width / 2, 0, -unit.depth / 2]}>
          {unit.plan.map((r) => (
            <mesh key={r.id} position={[r.x + r.w / 2, 0.03, r.y + r.d / 2]} receiveShadow>
              <boxGeometry args={[r.w, 0.06, r.d]} />
              <meshStandardMaterial color={FLOOR[r.kind]} />
            </mesh>
          ))}
          {boxes.map((b, i) => (
            <mesh key={i} position={[b.x, b.z, b.y]} castShadow receiveShadow>
              <boxGeometry args={[b.sx, b.sz, b.sy]} />
              {b.kind === 'glass' ? (
                <meshStandardMaterial color="#9fd0ee" transparent opacity={0.35} />
              ) : (
                <meshStandardMaterial color="#f2efe9" />
              )}
            </mesh>
          ))}
          {/* window side marker */}
          <mesh position={[unit.width / 2, 0.01, -0.6]}>
            <boxGeometry args={[unit.width, 0.02, 0.3]} />
            <meshBasicMaterial color="#7fb6e0" />
          </mesh>
        </group>
      )}
      <OrbitControls makeDefault target={[0, 0, 0]} />
    </Canvas>
  )
}
