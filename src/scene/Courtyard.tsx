// The courtyard between the towers: drive, paved paths, planted beds, playground, fountain, pergola, lamps.
// Flat parts come from the traced site plan; everything standing is merged into one mesh with vertex colours.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry,
  InstancedMesh, LatheGeometry, Matrix4, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, Path, RepeatWrapping, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { siteToWorld } from '../data/building'
import { useStore } from '../store'
import { dirtyShadows } from './frame'
import { BEDS, DRIVE, FLOWERS, FOUNTAIN, ISLAND, LAWNS, PERGOLA, PLAY, RIBBONS, TREES, TREE_SIZE, inside, rnd, type Pt } from './yardLayout'

const BASE = 0.13 // the island stands one kerb above the drive
const BED = 0.2

// ---------- flat parts ----------
const shapeOf = (poly: Pt[], holes: Pt[][] = []) => {
  const to = (p: Pt) => { const [x, z] = siteToWorld(p[0], p[1]); return new Vector2(x, -z) }
  const s = new Shape(poly.map(to))
  s.holes = holes.map((h) => new Path(h.map(to)))
  return s
}
const flat = (shapes: Shape[], y: number) => {
  const g = new ShapeGeometry(shapes)
  g.rotateX(-Math.PI / 2)
  g.translate(0, y, 0)
  return g
}
/** a kerb: a thin raised band just outside an outline */
const kerb = (poly: Pt[], y0: number, y1: number, w = 0.12) => {
  const out: BufferGeometry[] = []
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = siteToWorld(...poly[i])
    const [bx, bz] = siteToWorld(...poly[(i + 1) % poly.length])
    const len = Math.hypot(bx - ax, bz - az)
    if (len < 0.02) continue
    const g = new BoxGeometry(len + w * 0.6, y1 - y0, w)
    g.rotateY(-Math.atan2(bz - az, bx - ax))
    g.translate((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2)
    out.push(g)
  }
  return out
}

function canvasTexture(size: number, metres: number, draw: (g: CanvasRenderingContext2D, n: number) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d')!, size)
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(1 / metres, 1 / metres)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}
const vary = (hex: string, k: number) => `#${new Color(hex).offsetHSL((Math.random() - 0.5) * k * 0.15, (Math.random() - 0.5) * k * 0.4, (Math.random() - 0.5) * k).getHexString()}`
const speckle = (g: CanvasRenderingContext2D, n: number, colours: string[], count: number, r: number) => {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colours[i % colours.length]
    g.fillRect(Math.random() * n, Math.random() * n, r * (0.5 + Math.random()), r * (0.5 + Math.random()))
  }
}
const pavers = (light: string, joint: string, cols: number, rows: number, metres: number) =>
  canvasTexture(512, metres, (g, n) => {
    g.fillStyle = joint
    g.fillRect(0, 0, n, n)
    const [w, h] = [n / cols, n / rows]
    for (let r = 0; r < rows; r++)
      for (let c = -1; c < cols; c++) {
        g.fillStyle = vary(light, 0.07)
        g.fillRect((c + (r % 2) / 2) * w + 1, r * h + 1, w - 2, h - 2)
      }
  })

function flatMaterials() {
  const std = (map: CanvasTexture, roughness = 0.95) => new MeshStandardMaterial({ map, roughness, envMapIntensity: 0.5 })
  return {
    asphalt: std(canvasTexture(256, 6, (g, n) => { g.fillStyle = '#4d4d50'; g.fillRect(0, 0, n, n); speckle(g, n, ['#434346', '#5a5a5d', '#4a4a4c'], 5000, 2) })),
    path: std(pavers('#c9c1b4', '#a59d90', 4, 8, 2.4)),
    walk: std(pavers('#b98f63', '#8c6b49', 3, 12, 2.4)),
    grass: std(canvasTexture(512, 7, (g, n) => { g.fillStyle = '#55752f'; g.fillRect(0, 0, n, n); speckle(g, n, ['#4a6a29', '#63853a', '#58792f', '#3f5d24', '#6e8f42'], 26000, 4) }), 1),
    rubber: std(canvasTexture(256, 3, (g, n) => { g.fillStyle = '#3f8f8b'; g.fillRect(0, 0, n, n); speckle(g, n, ['#388480', '#4a9b96', '#357a77'], 6000, 2) }), 0.9),
  }
}

/** a soft round light, for the ground under the lamps */
function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, '#fff')
  r.addColorStop(0.35, '#777')
  r.addColorStop(1, '#000')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

// ---------- standing things: small helpers that collect coloured parts ----------
class Kit {
  parts: BufferGeometry[] = []
  m = new Matrix4()
  at(p: Pt, turn = 0, y = BASE) {
    const [x, z] = siteToWorld(...p)
    this.m = new Matrix4().makeRotationY(turn).setPosition(x, y, z)
    return this
  }
  add(g0: BufferGeometry, color: string) {
    const g = g0.index ? g0.toNonIndexed() : g0
    g.applyMatrix4(this.m)
    const n = g.attributes.position.count
    const c = new Color(color)
    g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3))
    g.deleteAttribute('uv')
    this.parts.push(g)
    return this
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0, tilt = 0) {
    return this.add(new BoxGeometry(w, h, d).rotateX(tilt).rotateY(turn).translate(x, y + h / 2, z), color)
  }
  /** a round bar between two points */
  bar(a: [number, number, number], b: [number, number, number], r: number, color: string) {
    return this.add(new TubeGeometry(new CatmullRomCurve3([new Vector3(...a), new Vector3(...b)]), 1, r, 8, false), color)
  }
  tube(pts: [number, number, number][], r: number, color: string, seg = 24, closed = false) {
    return this.add(new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), closed), seg, r, 8, closed), color)
  }
  cyl(x: number, y: number, z: number, r: number, h: number, color: string, r1 = r, seg = 20) {
    return this.add(new CylinderGeometry(r1, r, h, seg).translate(x, y + h / 2, z), color)
  }
}

const STEEL = '#8d9499'
const WOOD = '#a9774a'
const DARK = '#3a3d40'

function bench(k: Kit, p: Pt, turn: number, back = true) {
  k.at(p, turn)
  for (const x of [-0.75, 0.75]) k.box(x, 0, 0, 0.07, 0.42, 0.42, DARK)
  for (const z of [-0.16, 0, 0.16]) k.box(0, 0.42, z, 1.9, 0.05, 0.13, WOOD)
  if (back) for (const y of [0.62, 0.79]) k.box(0, y, -0.25, 1.9, 0.12, 0.04, WOOD, 0, -0.15)
  if (back) for (const x of [-0.75, 0.75]) k.box(x, 0.42, -0.23, 0.06, 0.5, 0.05, DARK, 0, -0.15)
}

function playground(k: Kit) {
  const RED = '#d9483b'
  const YEL = '#f0b429'
  const BLU = '#2f7fc1'
  const GRN = '#4fa34a'
  const WHI = '#eceae4'
  const G = BED + 0.01
  // two towers with a bridge between them, a slide and a climbing wall
  k.at([60.6, 42.9], -0.38, G)
  const tower = (x: number, h: number, roof: string, side: string) => {
    for (const sx of [-0.65, 0.65]) for (const sz of [-0.65, 0.65]) k.cyl(x + sx, 0, sz, 0.055, h + 2.05, STEEL, 0.055, 10)
    k.box(x, h - 0.08, 0, 1.4, 0.08, 1.4, WOOD)
    k.add(new ConeGeometry(1.22, 0.85, 4, 1).rotateY(Math.PI / 4).translate(x, h + 2.4, 0), roof)
    for (const sz of [-0.66, 0.66]) k.box(x, h + 0.12, sz, 1.2, 0.62, 0.04, side)
  }
  tower(-1.75, 1.5, RED, YEL)
  tower(1.75, 1.1, BLU, GRN)
  // bridge
  for (let i = 0; i < 9; i++) k.box(-0.96 + i * 0.24, 1.36 - i * 0.04 - Math.sin((i / 8) * Math.PI) * 0.14, 0, 0.2, 0.05, 1, i % 2 ? WOOD : '#bb8a5c')
  for (const z of [-0.55, 0.55]) for (const up of [0.45, 0.8]) k.tube([[-1.1, 1.5 + up, z], [0, 1.18 + up, z], [1.1, 1.1 + up, z]], 0.022, STEEL, 10)
  // slide: a curved trough from the higher tower
  {
    const path = new CatmullRomCurve3([[-2.4, 1.5, 0], [-2.8, 1.42, 0], [-3.6, 0.78, 0.05], [-4.3, 0.34, 0.1], [-4.95, 0.24, 0.12]].map((p) => new Vector3(...(p as [number, number, number]))))
    const s = new Shape([[-0.02, -0.3], [0.2, -0.33], [0.2, -0.29], [0.02, -0.25], [0.02, 0.25], [0.2, 0.29], [0.2, 0.33], [-0.02, 0.3]].map(([a, b]) => new Vector2(-a, b)))
    k.add(new ExtrudeGeometry(s, { steps: 20, extrudePath: path, bevelEnabled: false }), YEL)
    k.cyl(-4.3, 0, 0.1, 0.04, 0.3, STEEL)
  }
  // climbing wall and ladder
  k.add(new BoxGeometry(1.2, 1.5, 0.06).rotateX(-0.42).translate(1.75, 0.6, 1.02), RED)
  for (let i = 0; i < 9; i++) { const y = 0.2 + (i % 5) * 0.21; k.add(new SphereGeometry(0.055, 8, 6).translate(1.3 + ((i * 0.37) % 0.95), y, 1.36 - y * 0.45), [YEL, BLU, WHI, GRN][i % 4]) }
  for (const z of [-0.28, 0.28]) k.bar([2.4, 1.15, z], [3.05, 0, z], 0.03, STEEL)
  for (let i = 1; i < 5; i++) k.bar([3.05 - i * 0.13, i * 0.23, -0.28], [3.05 - i * 0.13, i * 0.23, 0.28], 0.022, RED)

  // swings
  k.at([62.7, 39.9], -0.39, G)
  for (const x of [-1.9, 1.9]) for (const z of [-0.95, 0.95]) k.bar([x, 0, z], [x * 0.93, 2.3, 0], 0.05, BLU)
  k.bar([-1.9, 2.3, 0], [1.9, 2.3, 0], 0.055, BLU)
  for (const [x, a] of [[-0.85, 0.16], [0.85, -0.1]]) {
    for (const s of [-0.22, 0.22]) k.bar([x + s, 2.28, 0], [x + s, 0.5, a * 2], 0.012, STEEL)
    k.box(x, 0.45, a * 2, 0.5, 0.05, 0.2, x < 0 ? RED : YEL)
  }
  // roundabout
  k.at([58.6, 46.6], 0.3, G).cyl(0, 0.06, 0, 0.95, 0.09, RED, 0.95, 28).cyl(0, 0, 0, 0.06, 0.8, STEEL)
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.tube([[Math.cos(a) * 0.12, 0.78, Math.sin(a) * 0.12], [Math.cos(a) * 0.7, 0.78, Math.sin(a) * 0.7], [Math.cos(a) * 0.86, 0.15, Math.sin(a) * 0.86]], 0.022, YEL, 10) }
  // spring animals
  for (const [p, c, t] of [[[56, 43.4], GRN, 0.6], [[56.9, 44.9], BLU, 2.2]] as [Pt, string, number][]) {
    k.at(p, t, G)
    for (let i = 0; i < 5; i++) k.add(new TorusGeometry(0.12, 0.018, 6, 14).rotateX(Math.PI / 2).translate(0, 0.06 + i * 0.07, 0), DARK)
    k.box(0, 0.4, 0, 0.75, 0.24, 0.1, c).box(0.32, 0.6, 0, 0.26, 0.26, 0.1, c).box(-0.05, 0.62, 0, 0.32, 0.05, 0.26, WHI).bar([0.2, 0.72, -0.18], [0.2, 0.72, 0.18], 0.018, DARK)
  }
  // seesaw
  k.at([59.6, 45], 1.1, G).cyl(0, 0, 0, 0.12, 0.45, STEEL, 0.07)
  k.add(new BoxGeometry(2.6, 0.07, 0.2).rotateZ(0.16).translate(0, 0.5, 0), GRN)
  for (const s of [-1, 1]) k.bar([s * 0.95, 0.52 + s * 0.15, 0], [s * 0.95, 0.86 + s * 0.15, 0], 0.02, DARK)
}

function pergola(k: Kit) {
  k.at(PERGOLA, 0.12)
  for (const x of [-1.8, 1.8]) for (const z of [-1.3, 1.3]) k.box(x, 0, z, 0.14, 2.5, 0.14, WOOD)
  for (const z of [-1.3, 1.3]) k.box(0, 2.5, z, 4.5, 0.16, 0.1, WOOD)
  for (let i = 0; i < 12; i++) k.box(-2.1 + i * 0.382, 2.66, 0, 0.06, 0.12, 3.3, '#b98654')
  k.box(0, 0.7, 0, 1.5, 0.06, 0.75, WOOD).box(0, 0, 0, 0.12, 0.7, 0.5, DARK)
  for (const z of [-0.8, 0.8]) k.box(0, 0.42, z, 1.6, 0.05, 0.34, WOOD).box(-0.6, 0, z, 0.08, 0.42, 0.28, DARK).box(0.6, 0, z, 0.08, 0.42, 0.28, DARK)
}

const LAMPS: Pt[] = [[44.6, 47.6], [52.6, 41.7], [58.6, 39.2], [65.2, 36.4], [55.6, 49.25], [63.4, 49.25], [74.6, 45.9], [82.6, 43.4], [70.9, 45.6], [38.2, 38.8], [84, 34.2], [76.8, 51]]
function furniture(k: Kit) {
  for (const p of LAMPS) k.at(p).cyl(0, 0, 0, 0.09, 0.12, DARK).cyl(0, 0, 0, 0.045, 3.3, DARK, 0.035, 10).cyl(0, 3.3, 0, 0.17, 0.05, DARK).cyl(0, 3.62, 0, 0.19, 0.05, DARK)
  // benches face the playground, the fountain and the walkway
  const face = (p: Pt, q: Pt) => Math.atan2(q[0] - p[0], q[1] - p[1])
  const list: [Pt, Pt][] = [
    [[55.6, 40.6], PLAY[0]], [[61.8, 38.1], [62, 42]], [[59, 49], [59, 45]], [[62.2, 47.4], [60, 44]],
    [[70.4, 47.9], [70, 44]], [[46, 43], [47.4, 46]],
  ]
  for (const [p, q] of list) bench(k, p, face(p, q))
  for (const a of [0.2, 1.75, 3.3, 4.85]) { const p: Pt = [FOUNTAIN[0] + Math.sin(a) * 2.95, FOUNTAIN[1] + Math.cos(a) * 2.95]; bench(k, p, face(p, FOUNTAIN)) }
  for (const p of [[54.4, 41.2], [77.9, 47], [43, 37.6]] as Pt[]) k.at(p).cyl(0, 0, 0, 0.2, 0.75, DARK, 0.23).cyl(0, 0.75, 0, 0.24, 0.05, WOOD)
}

function fountainStone(k: Kit) {
  const v = (a: [number, number][]) => a.map(([x, y]) => new Vector2(x, y))
  k.at(FOUNTAIN)
  k.add(new LatheGeometry(v([[1.72, 0.1], [1.72, 0.5], [1.68, 0.55], [2.05, 0.55], [2.05, 0.47], [1.95, 0.42], [1.95, 0]]).reverse(), 48), '#d8d0c3')
  k.add(new LatheGeometry(v([[0, 0], [0.42, 0], [0.42, 0.2], [0.16, 0.35], [0.14, 1.02], [0.3, 1.1], [0.78, 1.26], [0.8, 1.32], [0.72, 1.32], [0.2, 1.17], [0, 1.17]]), 36), '#d8d0c3')
}

const jetVert = /* glsl */ `
attribute vec4 jet; attribute vec2 seed; uniform float time; varying float vA;
void main() {
  // jet: direction x, z, upward speed, start height; seed: phase, sideways spread
  float up = jet.z; float fall = 9.8; float end = jet.w > 1.0 ? 0.42 : 0.5;
  float life = (up + sqrt(up * up + 2.0 * fall * (jet.w - end))) / fall;
  float t = fract(seed.x + time / life) * life;
  vec2 dir = jet.xy; vec3 p = vec3(dir.x * t, jet.w + up * t - 0.5 * fall * t * t, dir.y * t);
  p.xz += seed.y * vec2(-dir.y, dir.x) * t * 0.12;
  vec3 vel = normalize(vec3(dir.x, up - fall * t, dir.y) + 1e-4);
  vec3 side = normalize(cross(vel, vec3(0.31, 0.2, 0.93))); vec3 other = cross(vel, side);
  float s = mix(0.012, 0.028, t / life);
  vec3 q = p + vel * position.y * (0.05 + s) + side * position.x * s + other * position.z * s;
  // start points stand on a ring for the outer jets
  q.xz += jet.w > 1.0 ? vec2(0.0) : -normalize(dir) * 1.45;
  vA = 0.75 - 0.4 * t / life;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
}`
const jetFrag = /* glsl */ `
uniform vec3 tint; varying float vA;
void main() { gl_FragColor = vec4(tint, vA);
  #include <colorspace_fragment>
}`
const waterFrag = /* glsl */ `
uniform float time; uniform vec3 tint; varying vec2 vP;
void main() {
  float r = length(vP); float a = atan(vP.y, vP.x);
  float w = sin(r * 17.0 - time * 5.0) * 0.5 + sin(vP.x * 11.0 + time * 1.7) * sin(vP.y * 9.0 - time * 2.1) * 0.5;
  vec3 c = mix(vec3(0.05, 0.26, 0.32), vec3(0.22, 0.52, 0.56), 0.5 + 0.35 * w);
  c += smoothstep(0.62, 1.0, w) * 0.35;
  gl_FragColor = vec4(c * tint, 0.93);
  #include <colorspace_fragment>
}`
const waterVert = /* glsl */ `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

function Fountain({ night }: { night: number }) {
  const [x, z] = siteToWorld(...FOUNTAIN)
  const { jets, pool, bowl, jetMat, waterMat } = useMemo(() => {
    const drop = new OctahedronGeometry(1, 0)
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', drop.attributes.position)
    const jet: number[] = []
    const seed: number[] = []
    for (let j = 0; j < 12; j++) {
      const a = (j / 12) * Math.PI * 2
      // twelve arcs from the rim towards the middle
      for (let i = 0; i < 46; i++) { jet.push(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 4.1, 0.55); seed.push((i + rnd() * 0.7) / 46, rnd() - 0.5) }
    }
    // the plume in the middle spreads as it falls
    for (let i = 0; i < 420; i++) { const a = rnd() * 6.283; const s = 0.12 + rnd() * 0.38; jet.push(Math.cos(a) * s, Math.sin(a) * s, 3.6 + rnd() * 0.9, 1.3); seed.push(rnd(), rnd() - 0.5) }
    g.setAttribute('jet', new InstancedBufferAttribute(new Float32Array(jet), 4))
    g.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(seed), 2))
    g.instanceCount = seed.length / 2
    const tint = { value: new Color() }
    const time = { value: 1.3 }
    return {
      jets: g,
      pool: new CylinderGeometry(1.74, 1.74, 0.01, 48),
      bowl: new CylinderGeometry(0.73, 0.73, 0.01, 32),
      jetMat: new ShaderMaterial({ vertexShader: jetVert, fragmentShader: jetFrag, uniforms: { time, tint }, transparent: true, depthWrite: false }),
      waterMat: new ShaderMaterial({ vertexShader: waterVert, fragmentShader: waterFrag, uniforms: { time, tint: { value: new Color() } }, transparent: true }),
    }
  }, [])
  useEffect(() => {
    jetMat.uniforms.tint.value.set('#ffffff').lerp(new Color('#b9dcff'), night).multiplyScalar(1 - night * 0.25)
    // lamps under the water at night
    waterMat.uniforms.tint.value.setRGB(1, 1, 1).lerp(new Color(0.75, 1.25, 1.35), night)
  }, [night, jetMat, waterMat])
  useEffect(() => () => [jets, pool, bowl, jetMat, waterMat].forEach((d) => d.dispose()), [jets, pool, bowl, jetMat, waterMat])
  const middle = useMemo(() => new Vector3(x, 1, z), [x, z])
  // the water moves only while someone is close enough to see it, so an idle phone can rest
  useFrame((state, dt) => {
    if (!useStore.getState().settings.motion || useStore.getState().view !== 'site' || state.camera.position.distanceTo(middle) > 60) return
    jetMat.uniforms.time.value += Math.min(dt, 0.05)
    state.invalidate()
  })
  return (
    <group position={[x, BASE, z]}>
      <mesh geometry={pool} material={waterMat} position-y={0.45} />
      <mesh geometry={bowl} material={waterMat} position-y={1.29} />
      <mesh geometry={jets} material={jetMat} frustumCulled={false} renderOrder={3} />
    </group>
  )
}

/** names that the Blender export (tools/render/export_site.mjs) looks for */
const named = <T extends Record<string, { name: string }>>(set: T) => { for (const k in set) set[k].name = `yard ${k}`; return set }

export function Courtyard({ night }: { night: number }) {
  const invalidate = useThree((s) => s.invalidate)
  const mats = useMemo(() => named({ ...flatMaterials(), solid: new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.7 }), bulb: new MeshBasicMaterial(), pool: new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, map: glowTexture() }), flower: new MeshStandardMaterial({ roughness: 0.8 }), ghost: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }) }), [])
  const geo = useMemo(() => {
    const k = new Kit()
    k.m = new Matrix4()
    for (const g of [...kerb(ISLAND, 0, BASE + 0.03, 0.16), ...kerb(DRIVE, 0, 0.1, 0.14)]) k.add(g, '#b7b0a5')
    for (const b of [...BEDS, PLAY]) for (const g of kerb(b, BASE, BED + 0.04)) k.add(g, '#cfc8bc')
    for (const b of LAWNS) for (const g of kerb(b, 0, 0.12)) k.add(g, '#cfc8bc')
    playground(k)
    pergola(k)
    furniture(k)
    fountainStone(k)
    const spots = (list: [Pt, number][]) => list.map(([p, r]) => { const [x, z] = siteToWorld(...p); const g = new CylinderGeometry(r, r, 0.004, 40); g.translate(x, BED + 0.012, z); return g })
    const kr = new Kit()
    const tones = ['#e8a23a', '#d95f43', '#7cc3bd', '#e8a23a']
    spots([[[58.6, 46.6], 1.45], [[62.7, 39.9], 1.75], [[56.4, 44], 1.35], [[64.6, 38.9], 0.7]]).forEach((g, i) => { kr.m = new Matrix4(); kr.add(g, tones[i]) })
    const bulbs = LAMPS.map((p) => { const [x, z] = siteToWorld(...p); return new CylinderGeometry(0.13, 0.13, 0.27, 12).translate(x, BASE + 3.485, z) })
    const [fx, fz] = siteToWorld(...FOUNTAIN)
    const ring = new CylinderGeometry(3.4, 3.4, 0.004, 48).translate(fx, BASE + 0.006, fz)
    // uv in metres like the flat parts
    const uv = ring.attributes.uv as BufferAttribute
    const pos = ring.attributes.position
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i), -pos.getZ(i))
    return {
      asphalt: flat([shapeOf(DRIVE, [ISLAND])], 0.03),
      path: flat([shapeOf(ISLAND)], BASE),
      walk: mergeGeometries([flat(RIBBONS.map((r) => shapeOf(r)), BASE + 0.008), ring].map((g) => (g.index ? g.toNonIndexed() : g))),
      grass: mergeGeometries([flat(BEDS.map((r) => shapeOf(r)), BED), flat(LAWNS.map((r) => shapeOf(r)), 0.08)]),
      rubber: flat([shapeOf(PLAY)], BED + 0.005),
      solid: mergeGeometries([...k.parts, ...kr.parts]),
      bulb: mergeGeometries(bulbs),
      pool: mergeGeometries(LAMPS.map((p) => { const [x, z] = siteToWorld(...p); return new CircleGeometry(4.6, 32).rotateX(-Math.PI / 2).translate(x, BASE + 0.02, z) })),
    }
  }, [])
  const flowers = useMemo(() => {
    const m = new InstancedMesh(new IcosahedronGeometry(0.075, 0), mats.flower, FLOWERS.length)
    const tones = ['#e0567f', '#f2c33d', '#f4efe6', '#8a62b8', '#e0567f', '#ee8a3c'].map((c) => new Color(c))
    FLOWERS.forEach((p, i) => {
      const [x, z] = siteToWorld(...p)
      const s = 0.7 + rnd() * 0.8
      m.setMatrixAt(i, new Matrix4().makeScale(s, s * 0.8, s).setPosition(x, BED + 0.1 + rnd() * 0.1, z))
      m.setColorAt(i, tones[Math.floor(i / 14) % tones.length])
    })
    m.receiveShadow = true
    return m
  }, [mats])
  // the trees are pictures; these unseen crowns and trunks throw their shadows
  const casters = useMemo(() => {
    const parts = TREES.flatMap(([x0, y0, kind, k]) => {
      const [x, z] = siteToWorld(x0, y0)
      const h = TREE_SIZE[kind] * k
      const blob = (dx: number, dz: number, y: number, r: number) => new IcosahedronGeometry(r, 1).scale(1, 1.15, 1).translate(x + dx, y, z + dz)
      return [new CylinderGeometry(0.09, 0.13, h * 0.5, 6).toNonIndexed().translate(x, h * 0.25, z), blob(0, 0, h * 0.62, h * 0.2), blob(h * 0.12, h * 0.06, h * 0.48, h * 0.14), blob(-h * 0.11, -h * 0.08, h * 0.5, h * 0.15), blob(0.02 * h, -h * 0.1, h * 0.75, h * 0.12)]
    })
    return mergeGeometries(parts)
  }, [])
  useEffect(() => {
    mats.pool.color.set('#ffb35c').multiplyScalar(night * 0.08)
    mats.bulb.color.set('#f3efe4').lerp(new Color(2.6, 1.9, 1.1), night)
    // a touch of lamp light on the ground at night
    for (const m of [mats.path, mats.walk, mats.rubber, mats.grass]) { m.emissive.set('#ffb868'); m.emissiveIntensity = night * 0.05 }
    dirtyShadows()
    invalidate()
  }, [mats, night, invalidate])
  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()); Object.values(geo).forEach((g) => g.dispose()); casters.dispose(); flowers.geometry.dispose() }, [mats, geo, casters, flowers])
  const none = () => null
  return (
    <group>
      {(['asphalt', 'path', 'walk', 'grass', 'rubber'] as const).map((n) => <mesh key={n} geometry={geo[n]} material={mats[n]} receiveShadow raycast={none} />)}
      <mesh geometry={geo.solid} material={mats.solid} castShadow receiveShadow raycast={none} />
      <mesh geometry={geo.bulb} material={mats.bulb} raycast={none} />
      {night > 0.05 && <mesh geometry={geo.pool} material={mats.pool} raycast={none} renderOrder={1} />}
      <primitive object={flowers} raycast={none} />
      <mesh geometry={casters} material={mats.ghost} castShadow raycast={none} />
      <Fountain night={night} />
    </group>
  )
}
// used by CityBackdrop to clear its own trees from the island and the drive
export const inYard = (x: number, y: number) => inside([x, y], DRIVE) || LAWNS.some((l) => inside([x, y], l))
