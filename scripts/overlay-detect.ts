// Draws a detection on top of the plan: walls red, windows blue, doors orange, rooms tinted.
// npx tsx scripts/overlay-detect.ts plan.png out.png
import { readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { detectPlan } from '../src/import/detect'
const png = PNG.sync.read(readFileSync(process.argv[2]))
const t0 = Date.now()
const d = detectPlan({ width: png.width, height: png.height, data: png.data })
console.error(`${d.mode} ${Date.now() - t0} ms  t=${d.wallThickness} walls=${d.walls.length} windows=${d.windows.length} doors=${d.doors.length} rooms=${d.rooms.length} ppm=${d.ppmFromDoors?.toFixed(1)}`)
const out = new PNG({ width: png.width, height: png.height })
png.data.copy(out.data)
const W = png.width
const fill = (r: { x0: number; y0: number; x1: number; y1: number }, c: number[], a: number) => {
  for (let y = Math.max(0, r.y0); y < Math.min(png.height, r.y1); y++)
    for (let x = Math.max(0, r.x0); x < Math.min(W, r.x1); x++) {
      const i = (y * W + x) * 4
      for (let k = 0; k < 3; k++) out.data[i + k] = Math.round(out.data[i + k] * (1 - a) + c[k] * a)
    }
}
const pal = [[80, 200, 120], [90, 150, 230], [230, 200, 60], [200, 110, 220], [70, 200, 210], [240, 140, 90], [150, 190, 60], [230, 110, 150]]
d.rooms.forEach((r, i) => r.rects.forEach((q) => fill(q, pal[i % pal.length], 0.35)))
d.walls.forEach((q) => fill(q, [220, 30, 30], 0.75))
d.windows.forEach((q) => fill(q, [30, 90, 240], 0.9))
d.doors.forEach((q) => fill(q, [250, 150, 0], 0.9))
writeFileSync(process.argv[3], PNG.sync.write(out))
console.error(d.rooms.map((r) => `${r.id}:${r.area}`).join(' '))
