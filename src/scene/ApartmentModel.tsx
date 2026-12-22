// The baked apartment from Blender: light, shadows and materials are in one texture,
// so it is drawn unlit and looks like the renders from every angle.
import { useGLTF, useTexture } from '@react-three/drei'
import { useMemo } from 'react'
import { DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, SRGBColorSpace, type Material } from 'three'
import type { BuildingData } from '../data/building'
import type { RenderedPlan } from './renderedPlan'

export function ApartmentModel({ b, rp }: { b: BuildingData; rp: RenderedPlan }) {
  const m = rp.model!
  const { scene } = useGLTF(m.src)
  const light = useTexture(m.light, (t) => {
    t.colorSpace = SRGBColorSpace
    t.flipY = false
    t.anisotropy = 8
    // the texture is many small pieces side by side: blurry far-off copies would mix neighbours
    t.generateMipmaps = false
    t.minFilter = LinearFilter
  })
  const obj = useMemo(() => {
    const root = scene.clone(true)
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const old = o.material as Material & { transparent?: boolean; opacity?: number }
      if (o.name.startsWith('apartment')) {
        // baked: unlit, and drawn over the viewer's own walls where they meet
        o.material = new MeshBasicMaterial({ map: light, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
      } else if (o.name.startsWith('cap')) {
        // the cut tops of the walls, like the section of a plan
        o.material = new MeshBasicMaterial({ color: 0xe9e7e2, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
      } else if (old.transparent || (old.opacity ?? 1) < 1 || /glass|sheer|mirror/i.test(old.name)) {
        // glass and sheer curtains: a light tint, no costly refraction
        o.material = new MeshBasicMaterial({ color: 0xdfe7ee, transparent: true, opacity: /sheer/i.test(old.name) ? 0.45 : 0.18, depthWrite: false, side: DoubleSide })
      }
      o.castShadow = false
      o.receiveShadow = false
    })
    return root
  }, [scene, light])
  const [wx, wz] = b.toWorld(m.x, m.y)
  return <primitive object={obj} position={[wx, 0, wz]} scale={[m.sx, 1, m.sz]} />
}
