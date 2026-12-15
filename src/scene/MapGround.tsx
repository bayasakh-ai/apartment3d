import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DEFAULT_PROJECT } from '../content/site'
import { NORTH_ANGLE } from '../data/building'
import { useStore } from '../store'
import { dirtyShadows } from './frame'
import { googleCopyright, mapProvider, tileLayer } from './mapTiles'

// two layers: sharp photo over the site (~600 m) and a wider, softer one to the horizon (~3 km)
const LAYERS = [
  { z: 15, n: 4, order: -3 },
  { z: 18, n: 6, order: -2 },
]

/** Satellite photo of the real location, turned so its north matches the site's north. */
export function MapGround({ onFail }: { onFail: () => void }) {
  const invalidate = useThree((s) => s.invalidate)
  const setCredit = useStore((s) => s.setMapCredit)
  const loc = DEFAULT_PROJECT.location!
  const provider = mapProvider()

  const layers = useMemo(() => {
    if (provider === 'off') return []
    let failed = false
    const fail = () => {
      if (failed) return
      failed = true
      onFail()
    }
    return LAYERS.map((l) => ({
      ...l,
      ...tileLayer(provider, loc.lat, loc.lon, l.z, l.n, () => {
        dirtyShadows(1)
        invalidate()
      }, fail),
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, loc.lat, loc.lon])

  useEffect(() => () => layers.forEach((l) => l.texture.dispose()), [layers])

  useEffect(() => {
    if (provider === 'off') return
    if (provider === 'google') {
      setCredit('Google Maps')
      googleCopyright(loc.lat, loc.lon, 18).then((c) => c && setCredit(`Google Maps · ${c}`))
    } else setCredit('Powered by Esri · Esri, Vantor, Earthstar Geographics')
    return () => setCredit('')
  }, [provider, loc.lat, loc.lon, setCredit])

  return (
    // north on the drawing is rotated clockwise by NORTH_ANGLE from "up" (-z)
    <group rotation-y={(-NORTH_ANGLE * Math.PI) / 180}>
      {layers.map((l) => (
        <mesh key={l.z} rotation-x={-Math.PI / 2} position={[l.east, -0.02, l.south]} renderOrder={l.order} receiveShadow>
          <planeGeometry args={[l.size, l.size]} />
          {/* drawn first and without depth so the layers never flicker against each other */}
          <meshStandardMaterial map={l.texture} roughness={1} metalness={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
