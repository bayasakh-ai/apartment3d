// Turns the neighbourhood list (public/img/city/city.json, written by tools/render/city.py) into a few
// merged meshes. Light is fixed into the vertex colours, from the same sun as the rendered ground picture.
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'

export type City = {
  roofs: string[]
  walls: string[]
  fences: string[]
  cars: string[]
  /** x, z, turn, width, depth, wall height, roof height, roof shape (0 gable, 1 hip, 2 shed), roof, wall */
  house: number[][]
  /** x, z, radius */
  ger: number[][]
  /** x, z, turn, width, depth, height, facade */
  block: number[][]
  /** x, z, kind, scale */
  tree: number[][]
  /** x, z, turn, width, depth, fence height, fence colour */
  yard: number[][]
  /** x, z, turn, colour */
  car: number[][]
}

const SUN = new Vector3(-0.757, 0.407, 0.511).normalize()
type P = [number, number, number]

class Builder {
  pos: number[] = []
  col: number[] = []
  uv: number[] = []
  private a = new Vector3()
  private b = new Vector3()
  private n = new Vector3()
  /** local (x right, y back, h up) turned by `rot` and moved, in the plan's axes */
  constructor(private ox = 0, private oz = 0, private c = 1, private s = 0) {}
  at(x: number, z: number, rot: number) {
    this.ox = x
    this.oz = z
    this.c = Math.cos(rot)
    this.s = Math.sin(rot)
  }
  face(pts: P[], color: Color, uv?: [number, number][], shade = 1) {
    const w = pts.map(([x, y, h]) => new Vector3(this.ox + this.c * x - this.s * y, h, this.oz - this.s * x - this.c * y))
    this.a.subVectors(w[1], w[0])
    this.b.subVectors(w[w.length - 1], w[0])
    this.n.crossVectors(this.a, this.b).normalize()
    const sun = Math.max(0, this.n.dot(SUN))
    const sky = 0.55 + 0.45 * this.n.y
    const r = color.r * (0.42 * sky + 1.05 * sun) * shade
    const g = color.g * (0.5 * sky + 0.88 * sun) * shade
    const b = color.b * (0.66 * sky + 0.66 * sun) * shade
    for (let i = 1; i < w.length - 1; i++)
      for (const k of [0, i, i + 1]) {
        this.pos.push(w[k].x, w[k].y, w[k].z)
        this.col.push(r, g, b)
        if (uv) this.uv.push(uv[k][0], uv[k][1])
      }
  }
  /** four upright sides, seen from outside */
  sides(w: number, d: number, h0: number, h1: number, color: Color, uvAt?: (len: number) => [number, number][]) {
    const c: [number, number][] = [[-w, -d], [w, -d], [w, d], [-w, d]]
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = c[i]
      const [x1, y1] = c[(i + 1) % 4]
      this.face([[x0, y0, h0], [x1, y1, h0], [x1, y1, h1], [x0, y0, h1]], color, uvAt?.(Math.hypot(x1 - x0, y1 - y0)))
    }
  }
  geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    g.setAttribute('color', new BufferAttribute(Uint8Array.from(this.col, (v) => Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255))), 3, true))
    if (this.uv.length) g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2))
    return g
  }
}

const WHITE = new Color('#ffffff')
const GLASS = new Color('#20282e')
const FELT = new Color('#ddd8cb')
const DOOR = new Color('#b5492c')
const ROOF = new Color('#77736c')

const TYRE = new Color('#17181a')
const RIM = new Color('#a9adb2')
const TRIM = new Color('#26282b')
const LAMP = new Color('#f2f0e6')
const TAIL = new Color('#b3201c')
const PLATE = new Color('#dfe2e4')

/** One saloon car, nose towards +x: 4.5 m long, 1.8 m wide, with glass, wheels and lamps. */
function car(B: Builder, paint: Color, full: boolean) {
  // stations along the car: x, half width, sill height, shoulder height
  const body = [
    [-2.25, 0.7, 0.42, 0.82], [-2.12, 0.82, 0.3, 0.96], [-1.35, 0.89, 0.26, 0.99], [0, 0.91, 0.26, 0.96],
    [1.05, 0.9, 0.26, 0.93], [1.85, 0.84, 0.28, 0.78], [2.14, 0.74, 0.34, 0.66], [2.25, 0.62, 0.4, 0.58],
  ]
  for (let i = 0; i < body.length - 1; i++) {
    const [x0, w0, l0, h0] = body[i]
    const [x1, w1, l1, h1] = body[i + 1]
    for (const s of [-1, 1]) {
      const m0 = (l0 + h0) / 2 + 0.06
      const m1 = (l1 + h1) / 2 + 0.06
      const quad = (p: P[]) => B.face(s < 0 ? p : p.reverse(), paint)
      // the side bulges at its middle, then rolls in over the shoulder
      quad([[x0, s * (w0 - 0.05), l0], [x1, s * (w1 - 0.05), l1], [x1, s * w1, m1], [x0, s * w0, m0]])
      quad([[x0, s * w0, m0], [x1, s * w1, m1], [x1, s * (w1 - 0.1), h1], [x0, s * (w0 - 0.1), h0]])
      quad([[x0, s * (w0 - 0.1), h0], [x1, s * (w1 - 0.1), h1], [x1, 0, h1 + 0.03], [x0, 0, h0 + 0.03]])
    }
  }
  // nose and tail
  B.face([[2.25, -0.57, 0.4], [2.25, 0.57, 0.4], [2.25, 0.52, 0.6], [2.25, -0.52, 0.6]], TRIM)
  B.face([[-2.25, 0.65, 0.42], [-2.25, -0.65, 0.42], [-2.25, -0.6, 0.85], [-2.25, 0.6, 0.85]], paint)
  // cabin: glass all round under a painted roof
  const base = [[-1.75, 0.76], [1.0, 0.78]] // x, half width at the shoulder
  const roof = [[-1.05, 0.58], [0.25, 0.6]]
  const [hb, hr] = [0.95, 1.43]
  const [r0, r1] = [base[0], base[1]]
  const [t0, t1] = [roof[0], roof[1]]
  B.face([[r1[0], -r1[1], hb - 0.02], [r1[0], r1[1], hb - 0.02], [t1[0], t1[1], hr], [t1[0], -t1[1], hr]], GLASS, undefined, 1.5)
  B.face([[r0[0], r0[1], hb + 0.03], [r0[0], -r0[1], hb + 0.03], [t0[0], -t0[1], hr], [t0[0], t0[1], hr]], GLASS, undefined, 1.5)
  for (const s of [-1, 1]) {
    const side = (p: P[], c: Color, k = 1) => B.face(s < 0 ? p : p.reverse(), c, undefined, k)
    side([[r0[0], s * r0[1], hb], [r1[0], s * r1[1], hb], [t1[0], s * t1[1], hr], [t0[0], s * t0[1], hr]], paint)
    if (full) {
      // two side windows, a finger in front of the painted pillars
      const at = (u: number, v: number): P => {
        const xb = r0[0] + (r1[0] - r0[0]) * u
        const xt = t0[0] + (t1[0] - t0[0]) * u
        return [xb + (xt - xb) * v, s * (r0[1] + (t0[1] - r0[1]) * v + 0.025), hb + (hr - hb) * v]
      }
      side([at(0.12, 0.14), at(0.5, 0.14), at(0.5, 0.88), at(0.12, 0.88)], GLASS, 1.4)
      side([at(0.54, 0.14), at(0.93, 0.14), at(0.93, 0.88), at(0.54, 0.88)], GLASS, 1.4)
      // lamps
      side([[1.88, s * 0.86, 0.6], [2.2, s * 0.7, 0.55], [2.2, s * 0.68, 0.66], [1.88, s * 0.82, 0.74]], LAMP)
      side([[-2.2, s * 0.8, 0.72], [-1.95, s * 0.87, 0.72], [-1.95, s * 0.84, 0.88], [-2.2, s * 0.77, 0.88]], TAIL)
      B.face([[2.262, s < 0 ? -0.55 : 0.28, 0.5], [2.262, s < 0 ? -0.28 : 0.55, 0.5], [2.262, s < 0 ? -0.3 : 0.52, 0.6], [2.262, s < 0 ? -0.52 : 0.3, 0.6]], LAMP)
      B.face([[-2.262, s < 0 ? -0.35 : 0.62, 0.7], [-2.262, s < 0 ? -0.62 : 0.35, 0.7], [-2.262, s < 0 ? -0.58 : 0.35, 0.83], [-2.262, s < 0 ? -0.35 : 0.58, 0.83]], TAIL)
      // mirror
      side([[0.72, s * 0.98, 0.93], [0.88, s * 0.98, 0.93], [0.88, s * 0.98, 1.06], [0.72, s * 0.98, 1.06]], paint)
    }
  }
  const [ax, bx] = [t0[0], t1[0]]
  B.face([[ax, -t0[1], hr], [bx, -t1[1], hr], [bx, 0, hr + 0.05], [ax, 0, hr + 0.05]], paint)
  B.face([[ax, 0, hr + 0.05], [bx, 0, hr + 0.05], [bx, t1[1], hr], [ax, t0[1], hr]], paint)
  if (full) B.face([[-2.262, 0.24, 0.55], [-2.262, -0.24, 0.55], [-2.262, -0.24, 0.66], [-2.262, 0.24, 0.66]], PLATE)
  // wheels, standing a little proud of the body so their arches read
  const n = full ? 14 : 8
  for (const x of [-1.38, 1.36])
    for (const s of [-1, 1]) {
      const ring = (r: number, y: number): P[] => Array.from({ length: n }, (_, i) => {
        const q = (i / n) * Math.PI * 2 * -s
        return [x + Math.cos(q) * r, s * y, 0.33 + Math.sin(q) * r] as P
      })
      B.face(ring(0.4, 0.905), TRIM)
      B.face(ring(0.33, 0.925), TYRE)
      if (full) B.face(ring(0.2, 0.935), RIM)
    }
}

export function buildCity(city: City, reach: number, detail: number) {
  const near = (a: number[], r: number) => a[0] * a[0] + a[1] * a[1] < r * r
  const pal = (l: string[]) => l.map((h) => new Color('#' + h))
  const roofs = pal(city.roofs)
  const walls = pal(city.walls)
  const fences = pal(city.fences)
  const cars = pal(city.cars)
  const B = new Builder()

  for (const o of city.house) {
    if (!near(o, reach)) break
    const [x, z, rot, W, D, h, rh, shape, ri, wi] = o
    const [w, d, k] = [W / 2, D / 2, 0.45]
    const roof = roofs[ri]
    const wall = walls[wi]
    B.at(x, z, rot)
    B.sides(w, d, 0, h, wall)
    const [X, Y, e] = [w + k, d + k, h - 0.15]
    if (shape === 2) {
      B.face([[-X, -Y, h + 0.1], [X, -Y, h + 0.1], [X, Y, h + rh * 0.7], [-X, Y, h + rh * 0.7]], roof)
      B.face([[w, d, h], [-w, d, h], [-w, d, h + rh * 0.62], [w, d, h + rh * 0.62]], wall)
    } else {
      const r = shape === 1 ? w - d * 0.8 : X
      for (const s of [-1, 1]) {
        B.face([[X * s, Y * s, e], [-X * s, Y * s, e], [-r * s, 0, h + rh], [r * s, 0, h + rh]], roof)
        if (shape === 1) B.face([[X * s, -Y * s, e], [X * s, Y * s, e], [r * s, 0, h + rh]], roof)
        else B.face([[w * s, -d * s, h], [w * s, d * s, h], [w * s, 0, h + rh]], wall)
      }
    }
    if (near(o, detail)) {
      const n = Math.max(1, Math.round(W / 3))
      for (let f = 0; f < Math.max(1, Math.round(h / 2.8)); f++)
        for (let i = 0; i < n; i++) {
          const cx = -w + (W * (i + 0.5)) / n
          const z0 = 1 + 2.8 * f
          if (z0 + 1.2 > h) continue
          B.face([[cx - 0.6, -d - 0.05, z0], [cx + 0.6, -d - 0.05, z0], [cx + 0.6, -d - 0.05, z0 + 1.2], [cx - 0.6, -d - 0.05, z0 + 1.2]], GLASS)
        }
    }
  }

  for (const o of city.ger) {
    if (!near(o, reach)) break
    const [x, z, r] = o
    const n = near(o, detail) ? 14 : 8
    B.at(x, z, 0)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const b = ((i + 1) / n) * Math.PI * 2
      const p = (q: number, t: number, h: number): P => [Math.cos(q) * t, Math.sin(q) * t, h]
      B.face([p(a, r, 0), p(b, r, 0), p(b, r, 1.6), p(a, r, 1.6)], FELT)
      B.face([p(a, r * 1.05, 1.6), p(b, r * 1.05, 1.6), p(b, 0.6, 2.7), p(a, 0.6, 2.7)], FELT)
    }
    B.face([[-0.6, -0.6, 2.7], [0.6, -0.6, 2.7], [0.6, 0.6, 2.7], [-0.6, 0.6, 2.7]], DOOR)
    if (near(o, detail)) B.face([[-0.55, -r - 0.05, 0], [0.55, -r - 0.05, 0], [0.55, -r - 0.05, 1.5], [-0.55, -r - 0.05, 1.5]], DOOR)
  }

  for (const o of city.yard) {
    if (!near(o, detail)) break
    const [x, z, rot, W, D, h, c] = o
    B.at(x, z, rot)
    B.sides(W / 2, D / 2, 0, h, fences[c])
    // the inner faces, a hand's width in
    const [w, d] = [W / 2 - 0.12, D / 2 - 0.12]
    const q: [number, number][] = [[-w, -d], [-w, d], [w, d], [w, -d]]
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = q[i]
      const [x1, y1] = q[(i + 1) % 4]
      B.face([[x0, y0, 0], [x1, y1, 0], [x1, y1, h], [x0, y0, h]], fences[c])
    }
  }

  for (const o of city.car) {
    if (!near(o, detail)) break
    B.at(o[0], o[1], o[2])
    car(B, cars[o[3]], near(o, 140))
  }

  // blocks of flats: one mesh per facade picture (four storeys high, 8 or 9 bays of 3.2 m wide)
  const facades = [0, 1, 2, 3, 4].map(() => new Builder())
  for (const o of city.block) {
    if (!near(o, Math.max(reach, 1200))) break
    const [x, z, rot, w, d, h, f] = o
    const F = facades[f]
    const wide = (f < 2 ? 8 : 9) * 3.2
    F.at(x, z, rot)
    F.sides(w / 2, d / 2, 0, h, WHITE, (len) => [[0, 0], [len / wide, 0], [len / wide, h / 11.2], [0, h / 11.2]])
    B.at(x, z, rot)
    B.face([[-w / 2, -d / 2, h], [w / 2, -d / 2, h], [w / 2, d / 2, h], [-w / 2, d / 2, h]], ROOF)
    B.sides(2.2, 2.2, h, h + 2.6, ROOF)
    B.face([[-2.2, -2.2, h + 2.6], [2.2, -2.2, h + 2.6], [2.2, 2.2, h + 2.6], [-2.2, 2.2, h + 2.6]], ROOF)
  }
  return { city: B.geometry(), facades: facades.map((f) => f.geometry()) }
}
