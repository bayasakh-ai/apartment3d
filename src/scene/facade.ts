import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three'
import type { FacadeStyle } from '../plan/types'

// Facade looks, all drawn procedurally on a canvas (no image downloads).
// Facade geometry has world-space UVs in metres, so `size` is the real size of one texture tile.

const rand = (() => {
  let s = 1234567
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
})()

function shade(hex: string, k: number) {
  const c = new Color(hex)
  c.offsetHSL(0, 0, k)
  return `#${c.getHexString()}`
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, g: c.getContext('2d')! }
}

function finish(c: HTMLCanvasElement, sizeU: number, sizeV: number) {
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(1 / sizeU, 1 / sizeV)
  t.anisotropy = 4
  return t
}

/** Vertical metal cassette panels, 1.2 m wide, one horizontal joint per floor. */
function metalTexture(color: string) {
  const { c, g } = canvas(512, 512) // 2.4 m × 3 m
  for (let i = 0; i < 2; i++) {
    g.fillStyle = shade(color, (rand() - 0.5) * 0.06)
    g.fillRect(i * 256, 0, 256, 512)
    // brushed streaks
    for (let k = 0; k < 90; k++) {
      g.fillStyle = `rgba(255,255,255,${rand() * 0.035})`
      g.fillRect(i * 256 + rand() * 256, 0, 1, 512)
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.55)'
  g.fillRect(0, 0, 3, 512)
  g.fillRect(255, 0, 3, 512)
  g.fillRect(0, 0, 512, 3)
  return finish(c, 2.4, 3)
}

/** Running-bond brick, 250 × 65 mm with 10 mm mortar. */
function brickTexture(color: string) {
  const { c, g } = canvas(512, 512) // 1 m × 1 m
  g.fillStyle = '#cfc8bd'
  g.fillRect(0, 0, 512, 512)
  const bw = 512 / 4 // 4 bricks per metre
  const course = 512 / 13.33
  for (let row = 0; row < 14; row++) {
    const y = 512 - (row + 1) * course
    const off = row % 2 ? bw / 2 : 0
    for (let k = -1; k < 5; k++) {
      g.fillStyle = shade(color, (rand() - 0.5) * 0.12)
      g.fillRect(k * bw + off + 2.5, y + 2.5, bw - 5, course - 5)
    }
  }
  return finish(c, 1, 1)
}

/** Precast concrete panels, 3 m × 3 m, with speckle and soft weathering. */
function concreteTexture(color: string) {
  const { c, g } = canvas(512, 512)
  g.fillStyle = color
  g.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 9000; k++) {
    g.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'
    g.fillRect(rand() * 512, rand() * 512, 2, 2)
  }
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(1, 'rgba(60,50,40,0.06)')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 512)
  g.fillStyle = 'rgba(0,0,0,0.35)'
  g.fillRect(0, 0, 512, 2)
  g.fillRect(0, 0, 2, 512)
  return finish(c, 3, 3)
}

/** Curtain wall: tinted glass with aluminium mullions every 1.5 m and a transom at each floor. */
function glassTexture(color: string) {
  const { c, g } = canvas(256, 512) // 1.5 m × 3 m
  const grad = g.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, shade(color, 0.06))
  grad.addColorStop(1, shade(color, -0.06))
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 512)
  g.fillStyle = '#2b3035'
  g.fillRect(0, 0, 6, 512)
  g.fillRect(0, 0, 256, 10) // floor transom
  g.fillRect(0, 380, 256, 4) // spandrel line
  return finish(c, 1.5, 3)
}

/** The kindergarten: light plaster panels with a cheerful colour here and there. */
function kidsTexture() {
  const { c, g } = canvas(1024, 256) // 12 m × 3 m, eight panels
  const cols = ['#f8efdc', '#f2b632', '#f8efdc', '#f8efdc', '#4fa9a0', '#f8efdc', '#e8745a', '#f8efdc']
  cols.forEach((k, i) => {
    g.fillStyle = k
    g.fillRect(i * 128, 0, 128, 256)
    g.fillStyle = 'rgba(70,60,50,0.28)'
    g.fillRect(i * 128, 0, 2, 256)
  })
  g.fillRect(0, 0, 1024, 2)
  return finish(c, 12, 3)
}

const cache = new Map<string, CanvasTexture>()
function textureFor(style: FacadeStyle, color: string) {
  const key = `${style}:${color}`
  if (!cache.has(key)) {
    const t =
      style === 'metal' ? metalTexture(color) : style === 'brick' ? brickTexture(color) : style === 'concrete' ? concreteTexture(color) : glassTexture(color)
    cache.set(key, t)
  }
  return cache.get(key)!
}

/** Fresh materials for one floor (each floor fades on its own, so they are not shared). */
let kids: CanvasTexture | null = null
export function facadeMaterials(style: FacadeStyle, color: string, lobby: boolean, use?: string) {
  if (use === 'daycare') {
    const m = materialsOf('concrete', '#f3e6cd', false)
    m.wall.map = kids ??= kidsTexture()
    m.frame.color.set('#ffffff')
    m.frame.metalness = 0
    return m
  }
  return materialsOf(style, color, lobby)
}

function materialsOf(style: FacadeStyle, color: string, lobby: boolean) {
  const map = textureFor(lobby ? 'glass' : style, lobby ? '#4f6672' : color)
  const wall = new MeshStandardMaterial({ map, transparent: true })
  const isGlass = lobby || style === 'glass'
  if (isGlass) Object.assign(wall, { metalness: 0.45, roughness: 0.1, envMapIntensity: 1.8 })
  else if (style === 'metal') Object.assign(wall, { metalness: 0.55, roughness: 0.38, envMapIntensity: 1.4 })
  else Object.assign(wall, { metalness: 0, roughness: 0.9, envMapIntensity: 0.6 })

  const glass = new MeshStandardMaterial({
    color: isGlass ? shade(lobby ? '#4f6672' : color, -0.08) : '#4d6676',
    metalness: isGlass ? 0.45 : 0.7,
    roughness: 0.06,
    envMapIntensity: 2,
    transparent: true,
    opacity: 0.95,
    emissive: new Color('#ffc983'),
    emissiveIntensity: 0,
  })

  const band = style === 'glass' ? '#2a2e33' : style === 'metal' ? shade(color, -0.18) : style === 'brick' ? '#d2c9ba' : shade(color, -0.08)
  const slab = new MeshStandardMaterial({ color: band, roughness: 0.7, metalness: style === 'metal' ? 0.4 : 0, transparent: true })
  const frameColor = style === 'metal' && new Color(color).getHSL({ h: 0, s: 0, l: 0 }).l < 0.3 ? '#d9d5cc' : '#2b3035'
  const frame = new MeshStandardMaterial({ color: frameColor, metalness: 0.6, roughness: 0.35, transparent: true })
  const balcony = new MeshStandardMaterial({ color: '#d8d3ca', roughness: 0.8, transparent: true })
  const railGlass = new MeshStandardMaterial({ color: '#cfe6f2', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false, envMapIntensity: 1.5 })
  return { wall, glass, slab, frame, balcony, railGlass, isGlass }
}
