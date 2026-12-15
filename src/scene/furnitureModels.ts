// Low-poly furniture built from simple parts, one merged mesh per piece with vertex colours.
// Local frame: x across the front, z from the back (-d/2, against the wall) to the front (+d/2), y up.
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { FurnitureKind } from '../plan/types'

const C = {
  fabric: '#e4d8c6',
  cushion: '#efe7da',
  accent: '#e0a526',
  wood: '#c9a47c',
  woodDark: '#8a6748',
  white: '#f4f2ee',
  stone: '#e2ddd5',
  dark: '#34383f',
  screen: '#15181c',
  steel: '#a4a9ae',
  sheet: '#f1eee8',
  duvet: '#7e8088',
  throw: '#b9b2a6',
  rug: '#a7a59f',
  ceramic: '#fbfbfa',
  water: '#cfe1e8',
  leaf: '#5d8a48',
  pot: '#d8cfc1',
  lamp: '#f3e3c3',
}

type Part = BufferGeometry
function paint(g: BufferGeometry, color: string): BufferGeometry {
  const c = new Color(color)
  const n = g.getAttribute('position').count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r
    a[i * 3 + 1] = c.g
    a[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new Float32BufferAttribute(a, 3))
  return g
}
/** box by its min corner-free description: centre x, bottom y, centre z, sizes */
function box(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string): Part {
  const g = new BoxGeometry(Math.max(sx, 0.005), Math.max(sy, 0.005), Math.max(sz, 0.005))
  g.translate(x, y + sy / 2, z)
  return paint(g, color)
}
function cyl(x: number, y: number, z: number, r: number, h: number, color: string, seg = 16, r2 = r): Part {
  const g = new CylinderGeometry(r, r2, h, seg)
  g.translate(x, y + h / 2, z)
  return paint(g, color)
}
function ball(x: number, y: number, z: number, r: number, color: string): Part {
  const g = new SphereGeometry(r, 12, 8)
  g.translate(x, y, z)
  return paint(g, color)
}
function merged(parts: Part[]): BufferGeometry {
  // spheres/cylinders/boxes all carry position, normal, uv, color and an index
  const g = mergeGeometries(parts, false)!
  parts.forEach((p) => p.dispose())
  return g
}

function sofa(w: number, d: number): Part[] {
  const p: Part[] = []
  const arm = 0.16
  const backD = 0.22
  p.push(box(0, 0.06, 0, w, 0.32, d, C.fabric)) // base
  p.push(box(0, 0.06, -d / 2 + backD / 2, w, 0.74, backD, C.fabric)) // back
  for (const s of [-1, 1]) p.push(box(s * (w / 2 - arm / 2), 0.06, 0, arm, 0.56, d, C.fabric)) // arms
  const n = Math.max(2, Math.round((w - 2 * arm) / 0.7))
  const cw = (w - 2 * arm) / n
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + arm + cw * (i + 0.5)
    p.push(box(x, 0.38, backD / 2, cw - 0.03, 0.12, d - backD - 0.04, C.cushion)) // seat
    p.push(box(x, 0.42, -d / 2 + backD + 0.07, cw - 0.04, 0.4, 0.14, C.cushion)) // back cushion
  }
  p.push(box(-w / 2 + arm + 0.25, 0.5, -d / 2 + backD + 0.2, 0.36, 0.3, 0.1, C.accent)) // throw pillows
  p.push(box(w / 2 - arm - 0.25, 0.5, -d / 2 + backD + 0.2, 0.36, 0.3, 0.1, C.accent))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.05, 0.06, 0.05, C.woodDark))
  return p
}

function bed(w: number, d: number): Part[] {
  const p: Part[] = []
  p.push(box(0, 0, 0, w, 0.28, d, C.wood)) // frame
  p.push(box(0, 0.28, 0.02, w - 0.06, 0.2, d - 0.1, C.sheet)) // mattress
  p.push(box(0, 0, -d / 2 + 0.04, w + 0.06, 1.05, 0.08, C.woodDark)) // headboard
  p.push(box(0, 0.48, d * 0.14, w - 0.02, 0.06, d * 0.66, C.duvet)) // duvet
  p.push(box(0, 0.54, d * 0.36, w, 0.03, 0.45, C.throw)) // folded throw
  const pillows = w >= 1.2 ? [-w / 4, w / 4] : [0]
  for (const x of pillows) p.push(box(x, 0.48, -d / 2 + 0.32, Math.min(0.62, w / pillows.length - 0.08), 0.14, 0.38, C.white))
  if (w >= 1.2) p.push(box(w / 4, 0.62, -d / 2 + 0.5, 0.4, 0.12, 0.14, C.accent))
  return p
}

function nightstand(w: number, d: number): Part[] {
  return [box(0, 0, 0, w, 0.48, d, C.wood), box(0, 0.24, d / 2 + 0.005, w - 0.06, 0.004, 0.01, C.woodDark), cyl(0, 0.48, 0, 0.06, 0.05, C.dark), cyl(0, 0.53, 0, 0.015, 0.22, C.dark, 8), cyl(0, 0.72, 0, 0.12, 0.16, C.lamp, 16, 0.09)]
}

function wardrobe(w: number, d: number, h: number): Part[] {
  const p: Part[] = [box(0, 0, 0, w, h, d, C.wood)]
  const n = Math.max(2, Math.round(w / 0.5))
  const dw = w / n
  for (let i = 1; i < n; i++) p.push(box(-w / 2 + dw * i, 0.02, d / 2 + 0.004, 0.012, h - 0.04, 0.01, C.woodDark))
  for (let i = 0; i < n; i++) p.push(box(-w / 2 + dw * (i + 0.5) + (i % 2 ? -1 : 1) * (dw / 2 - 0.06), h * 0.45, d / 2 + 0.02, 0.02, 0.3, 0.02, C.steel))
  return p
}

function counter(w: number, d: number): Part[] {
  const p: Part[] = []
  const fridge = w >= 2.4 ? 0.7 : 0
  const run = w - fridge
  const x0 = -w / 2 + fridge
  p.push(box(x0 + run / 2, 0, 0, run, 0.86, d, C.white)) // base cabinets
  p.push(box(x0 + run / 2, 0, d / 2 - 0.05, run, 0.1, 0.02, C.dark)) // plinth shadow line
  const n = Math.max(2, Math.round(run / 0.6))
  for (let i = 1; i < n; i++) p.push(box(x0 + (run / n) * i, 0.12, d / 2 + 0.004, 0.01, 0.72, 0.01, C.stone))
  p.push(box(x0 + run / 2, 0.86, 0.01, run + 0.02, 0.04, d + 0.02, C.stone)) // worktop
  p.push(box(x0 + run * 0.3, 0.885, 0.02, 0.55, 0.02, 0.4, C.steel)) // sink
  p.push(cyl(x0 + run * 0.3, 0.9, -d / 2 + 0.1, 0.015, 0.28, C.steel, 8)) // tap
  p.push(box(x0 + run * 0.72, 0.9, 0.02, 0.58, 0.01, 0.5, C.dark)) // hob
  p.push(box(x0 + run / 2, 1.45, -d / 2 + 0.18, run, 0.72, 0.34, C.wood)) // upper cabinets
  if (fridge) {
    p.push(box(-w / 2 + fridge / 2, 0, -0.02, fridge - 0.04, 1.9, d - 0.02, C.steel))
    p.push(box(-w / 2 + fridge / 2, 0.02, d / 2 - 0.01, 0.01, 1.86, 0.02, C.dark))
  }
  return p
}

function dining(w: number, d: number): Part[] {
  const p: Part[] = [box(0, 0.72, 0, w, 0.04, d, C.wood)]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.05, 0.72, 0.05, C.woodDark))
  const chair = (x: number, z: number, back: number) => {
    p.push(box(x, 0.44, z, 0.42, 0.04, 0.42, C.fabric))
    p.push(box(x, 0.48, z + back * 0.19, 0.42, 0.42, 0.04, C.fabric))
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(x + sx * 0.17, 0, z + sz * 0.17, 0.03, 0.44, 0.03, C.woodDark))
  }
  const seats = w >= 1.3 ? [-w / 4, w / 4] : [0]
  for (const x of seats) {
    chair(x, -d / 2 - 0.22, -1)
    chair(x, d / 2 + 0.22, 1)
  }
  return p
}

function table(w: number, d: number): Part[] {
  const r = Math.min(w, d) / 2
  return [cyl(-w / 6, 0.38, 0, r, 0.04, C.white, 24), cyl(-w / 6, 0, 0, 0.04, 0.38, C.woodDark, 8), cyl(w / 3, 0.3, d / 6, r * 0.6, 0.03, C.wood, 20), cyl(w / 3, 0, d / 6, 0.03, 0.3, C.woodDark, 8), box(-w / 6, 0.42, 0, 0.22, 0.03, 0.16, C.accent)]
}

function tv(w: number, d: number): Part[] {
  return [box(0, 0.08, 0, w, 0.36, d, C.white), box(0, 0, 0, w - 0.1, 0.08, d - 0.06, C.dark), box(0, 0.75, -d / 2 + 0.05, w * 0.78, w * 0.78 * 0.56, 0.04, C.screen), ball(w / 2 - 0.2, 0.52, 0, 0.08, C.dark), box(-w / 2 + 0.25, 0.44, 0, 0.3, 0.06, 0.2, C.stone)]
}

function rug(w: number, d: number): Part[] {
  return [box(0, 0, 0, w, 0.012, d, C.rug), box(0, 0.002, 0, w - 0.2, 0.012, d - 0.2, '#b3b1ab')]
}

function tub(w: number, d: number): Part[] {
  return [box(0, 0, 0, w, 0.56, d, C.ceramic), box(0, 0.4, 0, w - 0.14, 0.17, d - 0.14, C.water), cyl(-w / 2 + 0.12, 0.56, -d / 2 + 0.1, 0.02, 0.2, C.steel, 8)]
}

function toilet(w: number, d: number): Part[] {
  return [cyl(0, 0, 0.06, 0.17, 0.4, C.ceramic, 16, 0.14), cyl(0, 0.4, 0.06, 0.2, 0.04, C.ceramic, 20), box(0, 0.4, -d / 2 + 0.1, w * 0.9, 0.38, 0.18, C.ceramic)]
}

function basin(w: number, d: number): Part[] {
  return [box(0, 0, 0, w, 0.78, d, C.white), box(0, 0.78, 0, w + 0.02, 0.06, d + 0.02, C.ceramic), box(0, 0.83, 0.02, w - 0.16, 0.01, d - 0.16, C.water), cyl(0, 0.84, -d / 2 + 0.07, 0.015, 0.18, C.steel, 8), box(0, 1.15, -d / 2 + 0.01, w * 0.9, 0.7, 0.02, '#d9e6ea')]
}

function cabinet(w: number, d: number, h: number): Part[] {
  return [box(0, 0, 0, w, h, d, C.white), box(0, h, 0, w + 0.02, 0.03, d + 0.02, C.wood), box(0, h * 0.5, d / 2 + 0.004, w - 0.04, 0.008, 0.01, C.stone)]
}

function plant(w: number): Part[] {
  const r = Math.min(0.18, w / 2)
  return [cyl(0, 0, 0, r, 0.36, C.pot, 14, r * 0.8), ball(0, 0.62, 0, r * 1.5, C.leaf), ball(r * 0.6, 0.85, 0.05, r, C.leaf), ball(-r * 0.5, 0.8, -0.05, r * 1.1, '#6d9a55')]
}

const cache = new Map<string, BufferGeometry>()
/** w across the front, d depth, h height (metres) */
export function furnitureGeometry(kind: FurnitureKind, w: number, d: number, h: number): BufferGeometry {
  const k = `${kind}:${w.toFixed(2)}:${d.toFixed(2)}:${h.toFixed(2)}`
  const hit = cache.get(k)
  if (hit) return hit
  const parts =
    kind === 'sofa' ? sofa(w, d)
    : kind === 'bed' ? bed(w, d)
    : kind === 'nightstand' ? nightstand(w, d)
    : kind === 'wardrobe' ? wardrobe(w, d, h)
    : kind === 'counter' ? counter(w, d)
    : kind === 'dining' ? dining(w, d)
    : kind === 'table' ? table(w, d)
    : kind === 'tv' ? tv(w, d)
    : kind === 'rug' ? rug(w, d)
    : kind === 'tub' ? tub(w, d)
    : kind === 'toilet' ? toilet(w, d)
    : kind === 'basin' ? basin(w, d)
    : kind === 'cabinet' ? cabinet(w, d, h)
    : plant(w)
  const g = merged(parts)
  cache.set(k, g)
  return g
}
