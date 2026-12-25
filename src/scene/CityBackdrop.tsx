// The neighbourhood around the live 3D model, from the same Blender scene as the spin pictures
// (tools/render/city.py, city_extra.py, city_far.py):
//   real 3D houses, gers, blocks, fences, cars and tree sprites (city.json)
//   ground.webp     straight-down picture, 700 m across;  ground-far.webp  3 km across
//   skyline.webp    360° panorama of only what lies beyond 1.4 km, on a dome 1.5 km away
import { useTexture } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import {
  CircleGeometry, Color, Fog, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry,
  RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector4, type Texture,
} from 'three'
import { HAS_YARD, SITE_CENTER, getBuilding, siteToWorld } from '../data/building'
import { useStore } from '../store'
import { inYard } from './Courtyard'
import { SHRUBS, TREES, TREE_SIZE } from './yardLayout'
import { buildCity, type City } from './cityMesh'

const EYE = 60
const FAR = 1500
const GROUND = 700
const HAZE = new Color('#b9c1cb')

const vert = /* glsl */ `
varying vec3 vW; varying vec2 vUv; varying float vD;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 v = viewMatrix * w; vD = length(v.xyz); gl_Position = projectionMatrix * v; }`

const hazeFn = /* glsl */ `
uniform vec3 haze;
vec3 air(vec3 c, float d) { return mix(c, haze, 0.93 * (1.0 - exp(-d / 5200.0))); }`

const skyFrag = /* glsl */ `
uniform sampler2D map; uniform vec3 tint; varying vec3 vW;
void main() {
  vec3 d = normalize(vW - vec3(0.0, ${EYE.toFixed(1)}, 0.0));
  // the panorama's middle column looks north (-z)
  vec2 uv = vec2(0.5 + atan(d.x, -d.z) / 6.2831853, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
  gl_FragColor = vec4(texture2D(map, uv).rgb * tint, 1.0);
  #include <colorspace_fragment>
}`

const groundFrag = /* glsl */ `
uniform sampler2D map; uniform vec3 tint; uniform float fade; varying vec2 vUv; varying float vD; ${hazeFn}
void main() {
  float a = fade > 0.5 ? 1.0 - smoothstep(0.38, 0.49, length(vUv - 0.5)) : 1.0;
  gl_FragColor = vec4(air(texture2D(map, vUv).rgb * tint, vD), a);
  #include <colorspace_fragment>
}`

const treeVert = /* glsl */ `
attribute vec4 spot; attribute float kind; uniform vec4 clear; varying vec2 vUv; varying float vD;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), 0.55));
  // no tree between the camera and the building being looked at (clear: x, z, half width, on)
  vec2 eye = cameraPosition.xz; vec2 way = clear.xy - eye; vec2 rel = spot.xy - eye;
  float along = clamp(dot(rel, way) / max(dot(way, way), 1.0), 0.0, 1.0);
  float size = spot.z * mix(1.0, step(clear.z, length(rel - way * along)), clear.w);
  vec3 w = vec3(spot.x, 0.0, spot.y) + right * position.x * size * spot.w + up * (position.y + 0.47) * size;
  vUv = (uv + vec2(mod(kind, 4.0), 1.0 - floor(kind / 4.0))) * vec2(0.25, 0.5);
  vec4 v = viewMatrix * vec4(w, 1.0); vD = length(v.xyz); gl_Position = projectionMatrix * v;
}`
const treeFrag = /* glsl */ `
uniform sampler2D map; uniform vec3 tint; varying vec2 vUv; varying float vD; ${hazeFn}
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.38) discard;
  gl_FragColor = vec4(air(t.rgb * tint, vD), 1.0);
  #include <colorspace_fragment>
}`

const facadeUrls = [0, 1, 2, 3, 4].map((i) => `/img/city/f${i}.jpg`)

export function CityBackdrop({ night, low }: { night: number; low: boolean }) {
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  const k = low ? '-2k' : ''
  const tex = useTexture([`/img/city/skyline${k}.webp`, `/img/spin/ground${k}.webp`, `/img/city/ground-far${k}.webp`, '/img/city/trees.webp', ...facadeUrls]) as Texture[]
  const [city, setCity] = useState<City | null>(null)
  useEffect(() => {
    let live = true
    fetch('/img/city/city.json')
      .then((r) => r.json())
      .then((c) => live && setCity(c))
      .catch(() => {}) // without the list the ground picture still shows
    return () => void (live = false)
  }, [])

  const mats = useMemo(() => {
    const [sky, ground, far, trees, ...fac] = tex
    for (const t of tex) {
      t.colorSpace = SRGBColorSpace
      t.anisotropy = 8
    }
    // mipmaps would draw a line where the panorama's two ends meet
    sky.generateMipmaps = false
    sky.minFilter = LinearFilter
    for (const f of fac) f.wrapS = f.wrapT = RepeatWrapping
    for (const t of tex) t.needsUpdate = true
    const tint = { value: new Color() }
    const haze = { value: new Color() }
    const clear = { value: new Vector4(0, 0, 0, 0) }
    const shader = (map: Texture, fragmentShader: string, more = {}, fade = 0, vertexShader = vert) =>
      new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { map: { value: map }, tint, haze, clear, fade: { value: fade } }, ...more })
    return {
      tint,
      haze,
      clear,
      sky: shader(sky, skyFrag, { side: 2, depthWrite: false }),
      far: shader(far, groundFrag),
      ground: shader(ground, groundFrag, { transparent: true, depthWrite: false }, 1),
      trees: shader(trees, treeFrag, { side: 2 }, 0, treeVert),
      city: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      facades: fac.map((map) => new MeshBasicMaterial({ map, vertexColors: true, toneMapped: false })),
    }
  }, [tex])

  const base = useMemo(() => {
    const dome = new Mesh(new SphereGeometry(FAR, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), mats.sky)
    dome.position.y = -0.6
    dome.renderOrder = -9
    const far = new Mesh(new CircleGeometry(FAR, 64).rotateX(-Math.PI / 2), mats.far)
    far.position.y = -0.6
    const near = new Mesh(new PlaneGeometry(GROUND, GROUND).rotateX(-Math.PI / 2), mats.ground)
    near.position.y = -0.05
    near.renderOrder = -5
    return [dome, far, near]
  }, [mats])

  const things = useMemo(() => {
    if (!city) return []
    const g = buildCity(city, low ? 900 : FAR, low ? 260 : 480)
    const list: Mesh[] = [new Mesh(g.city, mats.city), ...g.facades.map((f, i) => new Mesh(f, mats.facades[i]))]
    const reach = low ? 520 : 1100
    let t = city.tree.filter((a) => Math.hypot(a[0], a[1]) < reach)
    if (HAS_YARD) {
      // our own planting replaces the simple trees in the courtyard
      t = t.filter((a) => !inYard(a[0] + SITE_CENTER.x, a[1] + SITE_CENTER.y))
      t.push(...[...TREES, ...SHRUBS].map(([x, y, kind, k]) => [...siteToWorld(x, y), kind, k]))
    }
    const quad = new PlaneGeometry(1, 1)
    const geo = new InstancedBufferGeometry()
    geo.index = quad.index
    geo.setAttribute('position', quad.attributes.position)
    geo.setAttribute('uv', quad.attributes.uv)
    // where, how tall, and mirrored or not
    geo.setAttribute('spot', new InstancedBufferAttribute(Float32Array.from(t.flatMap((a, i) => [a[0], a[1], a[3] * TREE_SIZE[a[2]], i % 2 ? 1 : -1])), 4))
    geo.setAttribute('kind', new InstancedBufferAttribute(Float32Array.from(t, (a) => a[2]), 1))
    geo.instanceCount = t.length
    list.push(new Mesh(geo, mats.trees))
    for (const m of list) m.frustumCulled = false
    return list
  }, [city, mats, low])

  // scenery: clicks and hovers go straight past it
  for (const m of [...base, ...things]) m.raycast = () => {}
  useEffect(() => () => base.forEach((m) => m.geometry.dispose()), [base])
  useEffect(() => () => things.forEach((m) => m.geometry.dispose()), [things])
  useEffect(() => () => [mats.sky, mats.far, mats.ground, mats.trees, mats.city, ...mats.facades].forEach((m) => m.dispose()), [mats])

  // looking at a low building: the street trees in front of it step aside
  const view = useStore((s) => s.view)
  const buildingId = useStore((s) => s.buildingId)
  useEffect(() => {
    const b = getBuilding(buildingId)
    const low = view !== 'site' && b.spec.floors <= 3
    mats.clear.value.set(b.world.x, b.world.z, b.size * 0.55, low ? 1 : 0)
    invalidate()
  }, [mats, view, buildingId, invalidate])

  // evening and night: the same pictures, darker and bluer
  useEffect(() => {
    mats.tint.value.set(1, 1, 1).lerp(new Color(0.07, 0.09, 0.17), night)
    mats.haze.value.copy(HAZE).multiply(mats.tint.value)
    for (const m of [mats.city, ...mats.facades]) m.color.copy(mats.tint.value)
    // the same air for the 3D houses, close to the shader's
    scene.fog = new Fog(mats.haze.value.clone(), 60, 5600)
    invalidate()
    return () => void (scene.fog = null)
  }, [mats, night, scene, invalidate, things])

  return (
    <>
      {[...base, ...things].map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
      {/* our buildings' shadows on the ground picture */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow raycast={() => null}>
        <planeGeometry args={[460, 460]} />
        <shadowMaterial transparent opacity={0.42 * (1 - night)} color="#141a2a" depthWrite={false} />
      </mesh>
    </>
  )
}
