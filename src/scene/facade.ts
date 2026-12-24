import { AdditiveBlending, CanvasTexture, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three'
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

/**
 * The developer's finish: large light panels of mixed widths; the long joints step up and down from one
 * group of panels to the next. One tile is 12 m x 12 m and is laid by world position (see `byWorld`),
 * so panels run over several floors.
 */
function panelTexture(color: string) {
  const N = 1024
  const { c, g } = canvas(N, N)
  const m = N / 12
  g.fillStyle = color
  g.fillRect(0, 0, N, N)
  const groups = [2.4, 1.5, 2.1, 1.2, 2.7, 2.1] // metres, 12 in all
  const steps = [0, 6, 3, 9, 0, 6]
  let x = 0
  groups.forEach((w, i) => {
    for (const [from, tall] of [[steps[i], 6], [steps[i] + 6, 6]]) {
      let u = 0
      while (u < w - 0.05) {
        const pw = Math.min(w - u, [0.3, 0.6, 0.9, 0.6][Math.floor(rand() * 4)])
        const tone = shade(color, (rand() - 0.5) * 0.045)
        for (const wrap of [0, -12]) {
          const y = N - (from + wrap + tall) * m
          g.fillStyle = tone
          g.fillRect((x + u) * m, y, pw * m, tall * m)
          g.fillStyle = 'rgba(70,55,42,0.32)'
          g.fillRect((x + u) * m, y, 1.5, tall * m)
        }
        u += pw
      }
    }
    g.fillStyle = 'rgba(60,46,36,0.6)'
    for (const y of [steps[i], (steps[i] + 6) % 12]) g.fillRect(x * m, (N - y * m) % N, w * m, 2.5)
    g.fillRect(x * m, 0, 2.5, N)
    x += w
  })
  return finish(c, 12, 12)
}

/** Lay the texture by position in the world instead of per floor. */
function byWorld(mat: MeshStandardMaterial) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      #ifdef USE_MAP
        vec4 wq = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        wq = modelMatrix * wq;
        vMapUv = vec2(abs(normal.x) > 0.5 ? wq.z : wq.x, abs(normal.y) > 0.5 ? wq.z : wq.y) / 12.0;
      #endif`,
    )
  }
  mat.customProgramCacheKey = () => 'by-world'
}

/** At night every window has its own light: some bright, some dim, some off. */
function litWindows(mat: MeshStandardMaterial) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 rq = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          rq = instanceMatrix * rq;
        #endif
        vRoom = (modelMatrix * rq).xyz;`,
      )
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      vec3 rc = floor(vRoom / vec3(3.7, 3.0, 3.7));
      float rnd = fract(sin(dot(rc, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      totalEmissiveRadiance *= rnd < 0.28 ? 0.06 : 0.45 + rnd * 0.95;`,
    )
  }
  mat.customProgramCacheKey = () => 'lit-windows'
}

/** how much of the clear balcony glass shows */
export const PANE = 0.3

/** Upright bars of a railing, 11 cm apart, see-through between them. */
let bars: CanvasTexture | null = null
export function railingTexture() {
  if (bars) return bars
  const { c, g } = canvas(128, 32)
  g.fillStyle = '#3a3431'
  for (let i = 0; i < 4; i++) g.fillRect(i * 32 + 10, 0, 11, 32)
  return (bars = finish(c, 0.44, 1))
}
/** Soft light falling off to both sides of a light line. */
let halo: CanvasTexture | null = null
function haloTexture() {
  if (halo) return halo
  const { c, g } = canvas(64, 4)
  const k = g.createLinearGradient(0, 0, 64, 0)
  k.addColorStop(0, 'rgba(255,150,60,0)')
  k.addColorStop(0.5, 'rgba(255,170,80,0.9)')
  k.addColorStop(1, 'rgba(255,150,60,0)')
  g.fillStyle = k
  g.fillRect(0, 0, 64, 4)
  return (halo = finish(c, 1, 1))
}

const cache = new Map<string, CanvasTexture>()
function textureFor(style: FacadeStyle, color: string) {
  const key = `${style}:${color}`
  if (!cache.has(key)) {
    const t =
      style === 'panel' ? panelTexture(color) : style === 'metal' ? metalTexture(color) : style === 'brick' ? brickTexture(color) : style === 'concrete' ? concreteTexture(color) : glassTexture(color)
    cache.set(key, t)
  }
  return cache.get(key)!
}

/** Fresh materials for one floor (each floor fades on its own, so they are not shared). */
export function facadeMaterials(style: FacadeStyle, color: string, lobby: boolean, use?: string) {
  if (use === 'daycare') {
    const m = materialsOf('panel', '#e6d9c8', false)
    // the coloured window surrounds carry their own colour
    m.frame.vertexColors = true
    m.frame.color.set('#ffffff')
    m.frame.metalness = 0
    m.frame.roughness = 0.6
    return m
  }
  return materialsOf(style, color, lobby)
}

function materialsOf(style: FacadeStyle, color: string, lobby: boolean) {
  // the panel finish runs down to the ground; the older looks keep their glass base
  if (style === 'panel') lobby = false
  const map = textureFor(lobby ? 'glass' : style, lobby ? '#4f6672' : color)
  const wall = new MeshStandardMaterial({ map, transparent: true })
  const isGlass = lobby || style === 'glass'
  if (isGlass) Object.assign(wall, { metalness: 0.45, roughness: 0.1, envMapIntensity: 1.8 })
  else if (style === 'panel') {
    Object.assign(wall, { metalness: 0.15, roughness: 0.55, envMapIntensity: 0.9 })
    byWorld(wall)
  } else if (style === 'metal') Object.assign(wall, { metalness: 0.55, roughness: 0.38, envMapIntensity: 1.4 })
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

  litWindows(glass)

  const band = style === 'panel' ? '#cdc3b7' : style === 'glass' ? '#2a2e33' : style === 'metal' ? shade(color, -0.18) : style === 'brick' ? '#d2c9ba' : shade(color, -0.08)
  const slab = new MeshStandardMaterial({ color: band, roughness: 0.7, metalness: style === 'metal' ? 0.4 : 0, transparent: true })
  const frameColor = style === 'panel' ? '#38322e' : style === 'metal' && new Color(color).getHSL({ h: 0, s: 0, l: 0 }).l < 0.3 ? '#d9d5cc' : '#2b3035'
  const frame = new MeshStandardMaterial({ color: frameColor, metalness: 0.6, roughness: 0.35, transparent: true })
  const balcony = new MeshStandardMaterial({ color: '#d8d3ca', roughness: 0.8, transparent: true })
  const railGlass = new MeshStandardMaterial({ map: railingTexture(), roughness: 0.6, transparent: true, depthWrite: false, side: DoubleSide })
  const pane = new MeshStandardMaterial({ color: '#8fa6b0', metalness: 0.6, roughness: 0.04, envMapIntensity: 2.2, transparent: true, opacity: PANE, depthWrite: false })
  const dark = new MeshStandardMaterial({ color: style === 'panel' ? '#4d443e' : shade(color, -0.2), roughness: 0.65, metalness: 0.15, transparent: true })
  const led = new MeshBasicMaterial({ color: '#efe2cf', transparent: true })
  const glow = new MeshBasicMaterial({ map: haloTexture(), transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })
  // names for the Blender export (tools/render/export_site.mjs)
  Object.entries({ wall, glass, slab, frame, railGlass, pane, dark, led, glow }).forEach(([k, m]) => (m.name = k))
  return { wall, glass, slab, frame, balcony, railGlass, pane, dark, led, glow, isGlass, bands: style !== 'panel' }
}

const LED_DAY = new Color('#efe2cf')
const LED_NIGHT = new Color(2.4, 1.45, 0.62)
/** Light lines are nearly invisible by day and glow from dusk on. */
export function lightLeds(m: { led: MeshBasicMaterial; glow: MeshBasicMaterial }, night: number, opacity = 1) {
  m.led.color.copy(LED_DAY).lerp(LED_NIGHT, night)
  m.led.opacity = opacity
  m.glow.opacity = night * opacity
  m.glow.visible = m.glow.opacity > 0.01
}
