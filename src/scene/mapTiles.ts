/**
 * Real satellite photos under the хотхон.
 *
 * Providers:
 *  - esri   (default) Esri World Imagery. With VITE_ESRI_KEY it uses the ArcGIS Static Basemap Tiles
 *           service (512 px tiles, 2 million free tiles a month on a free ArcGIS Location Platform account);
 *           without a key it uses the public World Imagery tiles (fine for previews).
 *  - google Google Map Tiles API, satellite. Needs VITE_GOOGLE_MAPS_KEY (Map Tiles API enabled, billing on,
 *           key restricted to your site's address).
 *  - off
 * `?map=esri|google|off` in the address overrides the choice, for comparing.
 */
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'

export type Provider = 'esri' | 'google' | 'off'

const ENV = import.meta.env as Record<string, string | undefined>
const GOOGLE_KEY = ENV.VITE_GOOGLE_MAPS_KEY
const ESRI_KEY = ENV.VITE_ESRI_KEY

export function mapProvider(): Provider {
  const q = new URLSearchParams(location.search).get('map')
  if (q === 'esri' || q === 'off') return q
  if (q === 'google') return GOOGLE_KEY ? 'google' : 'esri'
  // switched off for now (the user didn't like the look); ?map=esri or VITE_MAP_PROVIDER brings it back
  const env = ENV.VITE_MAP_PROVIDER
  if (env === 'google' && GOOGLE_KEY) return 'google'
  if (env === 'esri') return 'esri'
  return 'off'
}

type Source = {
  tile: number // px
  url: (z: number, x: number, y: number) => string
  credit: string
}

let googleSession: Promise<string> | null = null
function googleToken() {
  googleSession ??= fetch(`https://tile.googleapis.com/v1/createSession?key=${GOOGLE_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mapType: 'satellite', language: 'mn-MN', region: 'MN', scale: 'scaleFactor2x', highDpi: true }),
  })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Google session ${r.status}`))))
    .then((j: { session: string }) => j.session)
  return googleSession
}

async function sourceFor(p: Exclude<Provider, 'off'>): Promise<Source> {
  if (p === 'google') {
    const s = await googleToken()
    return {
      tile: 512, // 256 px tiles at 2× = 512 px images, same ground area as 256 tiles
      url: (z, x, y) => `https://tile.googleapis.com/v1/2dtiles/${z}/${x}/${y}?session=${s}&key=${GOOGLE_KEY}`,
      credit: 'Google Maps',
    }
  }
  if (ESRI_KEY)
    return {
      tile: 512, // these 512 px tiles cover the area of four 256 px tiles one level deeper
      url: (z, x, y) =>
        `https://static-map-tiles-api.arcgis.com/arcgis/rest/services/static-basemap-tiles-service/v1/arcgis/imagery/static/tile/${z - 1}/${y}/${x}?token=${ESRI_KEY}`,
      credit: 'Powered by Esri · Esri, Vantor, Earthstar Geographics',
    }
  return {
    tile: 256,
    url: (z, x, y) => `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    credit: 'Powered by Esri · Esri, Vantor, Earthstar Geographics',
  }
}

/** Google's copyright line for the area shown, as its terms ask. */
export async function googleCopyright(lat: number, lon: number, zoom: number): Promise<string> {
  try {
    const s = await googleToken()
    const d = 0.01
    const r = await fetch(
      `https://tile.googleapis.com/tile/v1/viewport?session=${s}&key=${GOOGLE_KEY}&zoom=${zoom}&north=${lat + d}&south=${lat - d}&east=${lon + d}&west=${lon - d}`,
    )
    const j = (await r.json()) as { copyright?: string }
    return j.copyright ?? ''
  } catch {
    return ''
  }
}

const EARTH = 40075016.686

/**
 * One square layer of tiles around a point, stitched into a canvas texture.
 * `z` is a zoom level in the usual 256 px scheme; `n` tiles a side (in that scheme).
 * Returns the texture, its size in metres and where its centre sits relative to the point (east, south).
 */
export function tileLayer(p: Exclude<Provider, 'off'>, lat: number, lon: number, z: number, n: number, onUpdate: () => void, onError: () => void) {
  const scale = 2 ** z
  const fx = ((lon + 180) / 360) * scale
  const s = Math.sin((lat * Math.PI) / 180)
  const fy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale
  const x0 = Math.floor(fx - n / 2 + 0.5)
  const y0 = Math.floor(fy - n / 2 + 0.5)
  const tileM = (EARTH * Math.cos((lat * Math.PI) / 180)) / scale

  const px = Math.min(512, Math.floor(2048 / n)) // texture px per 256-scheme tile (canvas ≤ 2048 px)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n * px
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#8f9a79'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearMipmapLinearFilter
  tex.anisotropy = 8

  let failed = false
  sourceFor(p)
    .then((src) => {
      // 512 px sources: one tile covers 2×2 tiles of the 256 scheme
      const step = src.tile === 512 && p === 'esri' ? 2 : 1
      const ax = Math.floor(x0 / step) * step
      const ay = Math.floor(y0 / step) * step
      for (let ty = ay; ty < y0 + n; ty += step)
        for (let tx = ax; tx < x0 + n; tx += step) {
          const img = new Image()
          img.crossOrigin = 'anonymous'
          img.decoding = 'async'
          img.onload = () => {
            ctx.drawImage(img, (tx - x0) * px, (ty - y0) * px, px * step, px * step)
            tex.needsUpdate = true
            onUpdate()
          }
          img.onerror = () => {
            if (!failed) {
              failed = true
              onError()
            }
          }
          img.src = src.url(z, tx / step, ty / step)
        }
    })
    .catch(onError)

  return {
    texture: tex,
    size: n * tileM,
    // centre of the layer relative to the point, in metres (x east, z south)
    east: (x0 + n / 2 - fx) * tileM,
    south: (y0 + n / 2 - fy) * tileM,
  }
}
