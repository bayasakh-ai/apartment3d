import { Environment as EnvMap, Lightformer, Sky } from '@react-three/drei'
import { useMemo, useState } from 'react'
import { DEFAULT_PROJECT } from '../content/site'
import { Color } from 'three'
import { COMPLEX, SITE, SITE_SIZE, siteToWorld } from '../data/building'
import { SHADOW_MAP } from '../device'
import { useStore } from '../store'
import { MapGround } from './MapGround'
import { mapProvider } from './mapTiles'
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

const SPREAD = Math.max(1, SITE_SIZE / 28) // keep neighbours clear of the site
const SITE_W = SITE.x1 - SITE.x0
const SITE_D = SITE.y1 - SITE.y0
const SHADOW = SITE_SIZE * 0.75 + 15

export function Environment() {
  const hour = useStore((s) => s.hour)
  const inside = useStore((s) => s.view === 'room')
  const quality = useStore((s) => s.settings.quality)
  const shadowMap = quality === 'low' ? 1024 : quality === 'high' ? 2048 : SHADOW_MAP
  const season = useStore((s) => s.season)
  const sun = useMemo(() => sunState(hour, season), [hour, season])
  const dayLight = 1 - sun.night
  // real satellite ground (falls back to the plain ground if the photos can't load)
  const realMapOn = useStore((s) => s.settings.realMap)
  const [mapFailed, setMapFailed] = useState(false)
  const realMap = realMapOn && !mapFailed && !!DEFAULT_PROJECT.location && mapProvider() !== 'off'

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
      <Sky ref={(sky: { renderOrder: number } | null) => { if (sky) sky.renderOrder = -10 }} sunPosition={sun.position} turbidity={6} rayleigh={sun.night > 0.5 ? 0.2 : 1.2} mieCoefficient={0.004} />
      <hemisphereLight args={[new Color('#dfe9f5'), new Color('#6b6a5e'), 0.25 + 0.55 * dayLight + (inside ? 0.45 : 0)]} />
      <directionalLight
        position={sun.position}
        intensity={2.6 * dayLight}
        color={sun.elevation < 0.25 ? '#ffc58a' : '#fff6e8'}
        castShadow
        shadow-mapSize={[shadowMap, shadowMap]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-SHADOW}
        shadow-camera-right={SHADOW}
        shadow-camera-top={SHADOW}
        shadow-camera-bottom={-SHADOW}
        shadow-camera-near={10}
        shadow-camera-far={600}
      />
      {/* faint moonlight so night views stay readable */}
      <directionalLight position={[-40, 60, 30]} intensity={0.25 * sun.night} color="#9fb4ff" />

      {/* ground: the real place, or a plain field */}
      {realMap ? (
        <MapGround onFail={() => setMapFailed(true)} />
      ) : (
        <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
          <planeGeometry args={[1200, 1200]} />
          <meshStandardMaterial color="#8f9a79" roughness={1} />
        </mesh>
      )}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[SITE_W + 16, SITE_D + 16]} />
        <meshStandardMaterial color="#c9c4ba" roughness={0.95} />
      </mesh>
      {!realMap && <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, SITE_D / 2 + 14]} receiveShadow>
        <planeGeometry args={[400, 9]} />
        <meshStandardMaterial color="#4a4d52" roughness={0.9} />
      </mesh>}

      {/* shared courtyard (area 7): lawn for now, landscaping comes later */}
      {(COMPLEX.courtyard ?? []).map((r, i) => {
        const [x, z] = siteToWorld((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2)
        return (
          <mesh key={`c${i}`} rotation-x={-Math.PI / 2} position={[x, 0.02 + i * 0.003, z]} receiveShadow>
            <planeGeometry args={[r.x1 - r.x0, r.y1 - r.y0]} />
            <meshStandardMaterial color="#7f9a62" roughness={1} />
          </mesh>
        )
      })}
      {/* stand-in neighbour blocks only without the real map */}
      {!realMap && NEIGHBOURS.map(([x, z, w, d, h], i) => (
        <mesh key={i} position={[x * SPREAD, h / 2, z * SPREAD]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#b9b4ab" roughness={0.9} emissive="#ffcf8a" emissiveIntensity={0.05 * sun.night} />
        </mesh>
      ))}
    </>
  )
}
