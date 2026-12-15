// Interior finishes the buyer can try: floors for dry rooms and wall finishes, all drawn on canvases.
// Room floors and walls have world-space UVs in metres, so a texture's `size` is its real tile size.
import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three'

export const FLOORS = ['oak', 'walnut', 'herringbone', 'greyOak', 'tile', 'marble'] as const
export const WALLS = ['white', 'warm', 'sage', 'stripes', 'geometric', 'botanical'] as const
export type FloorStyle = (typeof FLOORS)[number]
export type WallStyle = (typeof WALLS)[number]

/** Little preview colours for the picker. */
export const FLOOR_SWATCH: Record<FloorStyle, string> = {
  oak: 'linear-gradient(90deg,#c99d6c 0 30%,#b88a5b 30% 60%,#d2a876 60%)',
  walnut: 'linear-gradient(90deg,#6e4a33 0 35%,#5c3d29 35% 70%,#7a543a 70%)',
  herringbone: 'repeating-linear-gradient(45deg,#c9a27a 0 6px,#b58e66 6px 12px)',
  greyOak: 'linear-gradient(90deg,#a9a39a 0 30%,#968f86 30% 65%,#b3ada4 65%)',
  tile: 'repeating-linear-gradient(0deg,#d9d6d0 0 11px,#b9b5ae 11px 12px),#d9d6d0',
  marble: 'linear-gradient(135deg,#f1efea 40%,#cfcac2 45%,#f1efea 50%)',
}
export const WALL_SWATCH: Record<WallStyle, string> = {
  white: '#f2efe9',
  warm: '#e9dcc8',
  sage: '#c7cfbd',
  stripes: 'repeating-linear-gradient(90deg,#ece4d6 0 6px,#dccfba 6px 8px)',
  geometric: 'radial-gradient(circle at 50% 50%,#c9a26b 0 2px,transparent 3px) 0 0/8px 8px,#e8e1d4',
  botanical: 'radial-gradient(ellipse at 30% 40%,#8aa486 0 3px,transparent 4px) 0 0/10px 10px,#efeae0',
}

let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
function cv(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, g: c.getContext('2d')! }
}
function tex(c: HTMLCanvasElement, sizeU: number, sizeV: number) {
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(1 / sizeU, 1 / sizeV)
  t.anisotropy = 8
  return t
}
const jitter = (hex: string, k: number) => {
  const c = new Color(hex)
  c.offsetHSL(0, 0, (rnd() - 0.5) * k)
  return `#${c.getHexString()}`
}

/** wood grain inside one board */
function grain(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, base: string, horizontal: boolean) {
  g.fillStyle = jitter(base, 0.09)
  g.fillRect(x, y, w, h)
  const n = horizontal ? h / 2 : w / 2
  for (let k = 0; k < n; k++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + rnd() * 0.05})`
    if (horizontal) g.fillRect(x, y + rnd() * h, w, 1)
    else g.fillRect(x + rnd() * w, y, 1, h)
  }
  // a knot now and then
  if (rnd() < 0.25) {
    g.fillStyle = 'rgba(60,35,15,0.18)'
    g.beginPath()
    g.ellipse(x + rnd() * w, y + rnd() * h, horizontal ? 9 : 4, horizontal ? 4 : 9, 0, 0, Math.PI * 2)
    g.fill()
  }
}

/** planks 18 cm wide, staggered lengths; texture covers 1.44 m × 2.4 m */
function planks(base: string, seam: string) {
  const { c, g } = cv(512, 1024)
  const bw = 64
  for (let i = 0; i < 8; i++) {
    let y = -rnd() * 400
    while (y < 1024) {
      const len = 300 + rnd() * 380
      grain(g, i * bw, y, bw, len, base, false)
      g.fillStyle = seam
      g.fillRect(i * bw, y, bw, 2)
      y += len
    }
    g.fillStyle = seam
    g.fillRect(i * bw, 0, 2, 1024)
  }
  return tex(c, 1.44, 2.4)
}

function herringbone() {
  const { c, g } = cv(512, 512) // 0.8 m
  g.fillStyle = '#b48e66'
  g.fillRect(0, 0, 512, 512)
  const L = 128
  const W = 32
  for (let row = -4; row < 12; row++)
    for (let col = -4; col < 12; col++) {
      const ox = col * L + row * W
      const oy = row * W * 2 + col * 0
      g.save()
      g.translate(ox, oy)
      // pair of boards in a V
      g.save()
      g.rotate(Math.PI / 4)
      grain(g, 0, 0, L * 0.7, W * 0.7, '#c49b70', true)
      g.strokeStyle = 'rgba(70,45,25,0.5)'
      g.strokeRect(0, 0, L * 0.7, W * 0.7)
      g.restore()
      g.save()
      g.translate(W * 0.5, W * 0.5)
      g.rotate(-Math.PI / 4)
      grain(g, 0, 0, L * 0.7, W * 0.7, '#bd946a', true)
      g.strokeStyle = 'rgba(70,45,25,0.5)'
      g.strokeRect(0, 0, L * 0.7, W * 0.7)
      g.restore()
      g.restore()
    }
  return tex(c, 0.8, 0.8)
}

function tiles() {
  const { c, g } = cv(512, 512) // 1.2 m: 60 × 60 cm porcelain
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      g.fillStyle = jitter('#d8d4cd', 0.04)
      g.fillRect(i * 256, j * 256, 256, 256)
      for (let k = 0; k < 400; k++) {
        g.fillStyle = `rgba(120,110,100,${rnd() * 0.06})`
        g.fillRect(i * 256 + rnd() * 256, j * 256 + rnd() * 256, 2, 2)
      }
    }
  g.fillStyle = '#a9a49c'
  for (const v of [0, 255]) {
    g.fillRect(v, 0, 2, 512)
    g.fillRect(0, v, 512, 2)
  }
  return tex(c, 1.2, 1.2)
}

function marble() {
  const { c, g } = cv(512, 512) // 1.2 m slabs of 60 cm
  g.fillStyle = '#f0eee9'
  g.fillRect(0, 0, 512, 512)
  for (let v = 0; v < 14; v++) {
    g.strokeStyle = `rgba(${130 + rnd() * 40},${125 + rnd() * 30},${120 + rnd() * 30},${0.15 + rnd() * 0.3})`
    g.lineWidth = 0.5 + rnd() * 2
    g.beginPath()
    let x = rnd() * 512
    let y = 0
    g.moveTo(x, y)
    while (y < 512) {
      x += (rnd() - 0.5) * 50
      y += 20 + rnd() * 30
      g.lineTo(x, y)
    }
    g.stroke()
  }
  g.fillStyle = 'rgba(160,155,148,0.7)'
  for (const v of [0, 255]) {
    g.fillRect(v, 0, 1, 512)
    g.fillRect(0, v, 512, 1)
  }
  return tex(c, 1.2, 1.2)
}

function paint(color: string) {
  const { c, g } = cv(64, 64)
  g.fillStyle = color
  g.fillRect(0, 0, 64, 64)
  for (let k = 0; k < 300; k++) {
    g.fillStyle = `rgba(0,0,0,${rnd() * 0.025})`
    g.fillRect(rnd() * 64, rnd() * 64, 1, 1)
  }
  return tex(c, 0.5, 0.5)
}

function stripes() {
  const { c, g } = cv(256, 256) // 0.5 m
  g.fillStyle = '#ece4d6'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#dccdb6'
    g.fillRect(i * 64 + 40, 0, 18, 256)
    g.fillStyle = '#c9a26b'
    g.fillRect(i * 64 + 38, 0, 2, 256)
  }
  return tex(c, 0.5, 0.5)
}

function geometric() {
  const { c, g } = cv(256, 256) // 0.4 m, art-deco fans
  g.fillStyle = '#e6dfd2'
  g.fillRect(0, 0, 256, 256)
  g.strokeStyle = '#b7955f'
  g.lineWidth = 2.5
  for (let r = 0; r < 3; r++)
    for (let q = 0; q < 3; q++) {
      const x = q * 128 - (r % 2) * 64
      const y = r * 64 + 64
      for (const rad of [56, 40, 24]) {
        g.beginPath()
        g.arc(x + 64, y, rad, Math.PI, 2 * Math.PI)
        g.stroke()
      }
    }
  return tex(c, 0.4, 0.4)
}

function botanical() {
  const { c, g } = cv(256, 256) // 0.5 m leaves
  g.fillStyle = '#eee9df'
  g.fillRect(0, 0, 256, 256)
  const leaf = (x: number, y: number, a: number, s: number, col: string) => {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.fillStyle = col
    g.beginPath()
    g.ellipse(0, 0, 5 * s, 14 * s, 0, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,0.45)'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(0, -12 * s)
    g.lineTo(0, 12 * s)
    g.stroke()
    g.restore()
  }
  for (let k = 0; k < 26; k++) {
    const x = rnd() * 256
    const y = rnd() * 256
    const col = ['#7f9c7a', '#93ad8a', '#6c8a6b', '#b8c7a6'][k % 4]
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) leaf(x + dx, y + dy, rnd() * Math.PI, 0.8 + rnd() * 0.7, col)
  }
  return tex(c, 0.5, 0.5)
}

const floorCache = new Map<FloorStyle, MeshStandardMaterial>()
export function floorMaterial(s: FloorStyle) {
  let m = floorCache.get(s)
  if (!m) {
    seed = 7 + FLOORS.indexOf(s)
    const map =
      s === 'oak' ? planks('#c99d6c', 'rgba(90,60,35,0.45)')
      : s === 'walnut' ? planks('#6c4831', 'rgba(30,18,10,0.55)')
      : s === 'greyOak' ? planks('#a59f95', 'rgba(70,65,58,0.45)')
      : s === 'herringbone' ? herringbone()
      : s === 'tile' ? tiles()
      : marble()
    m = new MeshStandardMaterial({ map, roughness: s === 'marble' ? 0.25 : s === 'tile' ? 0.45 : 0.6, metalness: 0 })
    floorCache.set(s, m)
  }
  return m
}

/** Bathrooms keep tiles; balconies keep their own paving. */
export const tileMaterial = () => floorMaterial('tile')

const wallCache = new Map<WallStyle, MeshStandardMaterial>()
export function wallMaterial(s: WallStyle) {
  let m = wallCache.get(s)
  if (!m) {
    seed = 31 + WALLS.indexOf(s)
    const map = s === 'white' ? paint('#f2efe9') : s === 'warm' ? paint('#e9dcc8') : s === 'sage' ? paint('#c7cfbd') : s === 'stripes' ? stripes() : s === 'geometric' ? geometric() : botanical()
    m = new MeshStandardMaterial({ map, roughness: 0.9 })
    wallCache.set(s, m)
  }
  return m
}

/** Plain colour of each wall finish, for the overhead view (patterns there look busy). */
const WALL_TINT: Record<WallStyle, string> = { white: '#f2efe9', warm: '#e9dcc8', sage: '#c7cfbd', stripes: '#e6dccb', geometric: '#e3d9c8', botanical: '#e3e6da' }
const tintCache = new Map<WallStyle, MeshStandardMaterial>()
export function wallTintMaterial(s: WallStyle) {
  let m = tintCache.get(s)
  if (!m) tintCache.set(s, (m = new MeshStandardMaterial({ color: WALL_TINT[s], roughness: 0.9 })))
  return m
}
