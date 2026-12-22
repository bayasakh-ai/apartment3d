import { Environment as EnvMap, Lightformer, Sky, useTexture } from '@react-three/drei'
import { Suspense, useMemo, useState } from 'react'
import { DEFAULT_PROJECT } from '../content/site'
import { Color, SRGBColorSpace } from 'three'
import GROUND from '../data/real/site_ground.json'
import { SITE_SIZE, siteToWorld } from '../data/building'
import { SHADOW_MAP } from '../device'
import { useStore } from '../store'
import { CityBackdrop } from './CityBackdrop'
import { MapGround } from './MapGround'
import { mapProvider } from './mapTiles'
import { sunState } from './sun'

const SMALL = Math.min(window.screen.width, window.screen.height) < 700
const SHADOW = SITE_SIZE * 0.75 + 15

function SiteGround() {
  const tex = useTexture('/img/site-ground.jpg')
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  const [x, z] = siteToWorld((GROUND.x0 + GROUND.x1) / 2, (GROUND.y0 + GROUND.y1) / 2)
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.01, z]} receiveShadow>
      <planeGeometry args={[GROUND.x1 - GROUND.x0, GROUND.y1 - GROUND.y0]} />
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  )
}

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

      {/* around the buildings: the satellite map when it is set up, otherwise the rendered neighbourhood */}
      {realMap ? (
        <>
          <MapGround onFail={() => setMapFailed(true)} />
          <Suspense fallback={null}>
            <SiteGround />
          </Suspense>
        </>
      ) : (
        <>
          <mesh rotation-x={-Math.PI / 2} position-y={-0.9} receiveShadow>
            <planeGeometry args={[3000, 3000]} />
            <meshStandardMaterial color="#8f8a70" roughness={1} />
          </mesh>
          <Suspense fallback={null}>
            <CityBackdrop night={sun.night} low={SMALL || quality === 'low'} />
          </Suspense>
        </>
      )}
    </>
  )
}
