import { Environment as EnvMap, Lightformer, Sky } from '@react-three/drei'
import { useMemo } from 'react'
import { Color } from 'three'
import { BOUNDS, SIZE } from '../data/building'
import { SHADOW_MAP } from '../device'
import { useStore } from '../store'
import { sunState } from './sun'

const NEIGHBOURS: [number, number, number, number, number][] = [
  // x, z, w, d, h
  [-48, -10, 16, 22, 24],
  [44, -6, 14, 30, 33],
  [-40, 38, 30, 12, 15],
  [30, 42, 22, 14, 42],
  [0, 70, 40, 14, 27],
  [-70, -50, 20, 20, 18],
  [65, -55, 18, 18, 30],
]

const SPREAD = Math.max(1, SIZE / 28) // keep neighbours clear of bigger buildings

export function Environment() {
  const hour = useStore((s) => s.hour)
  const inside = useStore((s) => s.view === 'room')
  const season = useStore((s) => s.season)
  const sun = useMemo(() => sunState(hour, season), [hour, season])
  const dayLight = 1 - sun.night

  return (
    <>
      {/* reflections for glass and metal: a soft studio-sky made of light panels, no downloads */}
      <EnvMap resolution={256} frames={1} environmentIntensity={0.22 + 0.4 * dayLight}>
        <Lightformer form="rect" intensity={2.2} color="#dfeaf7" scale={[60, 60, 1]} position={[0, 30, 0]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} color="#ffffff" scale={[40, 10, 1]} position={[0, 6, -30]} />
        <Lightformer form="rect" intensity={0.9} color="#ffe2b8" scale={[40, 10, 1]} position={[30, 6, 0]} rotation-y={-Math.PI / 2} />
        <Lightformer form="rect" intensity={0.7} color="#cfe0ff" scale={[40, 10, 1]} position={[-30, 6, 0]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={0.35} color="#8a8f7a" scale={[80, 80, 1]} position={[0, -10, 0]} rotation-x={-Math.PI / 2} />
      </EnvMap>
      <Sky sunPosition={sun.position} turbidity={6} rayleigh={sun.night > 0.5 ? 0.2 : 1.2} mieCoefficient={0.004} />
      <hemisphereLight args={[new Color('#dfe9f5'), new Color('#6b6a5e'), 0.25 + 0.55 * dayLight + (inside ? 0.45 : 0)]} />
      <directionalLight
        position={sun.position}
        intensity={2.6 * dayLight}
        color={sun.elevation < 0.25 ? '#ffc58a' : '#fff6e8'}
        castShadow
        shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-near={10}
        shadow-camera-far={300}
      />
      {/* faint moonlight so night views stay readable */}
      <directionalLight position={[-40, 60, 30]} intensity={0.25 * sun.night} color="#9fb4ff" />

      {/* ground + plaza */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color="#8f9a79" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[BOUNDS.x1 - BOUNDS.x0 + 16, BOUNDS.y1 - BOUNDS.y0 + 16]} />
        <meshStandardMaterial color="#c9c4ba" roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, -(BOUNDS.y1 - BOUNDS.y0) / 2 - 12]} receiveShadow>
        <planeGeometry args={[400, 9]} />
        <meshStandardMaterial color="#4a4d52" roughness={0.9} />
      </mesh>

      {NEIGHBOURS.map(([x, z, w, d, h], i) => (
        <mesh key={i} position={[x * SPREAD, h / 2, z * SPREAD]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#b9b4ab" roughness={0.9} emissive="#ffcf8a" emissiveIntensity={0.05 * sun.night} />
        </mesh>
      ))}
    </>
  )
}
