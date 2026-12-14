import { readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { detectPlan } from '../src/import/detect'
const png = PNG.sync.read(readFileSync(process.argv[2]))
const t0 = Date.now()
const d = detectPlan({ width: png.width, height: png.height, data: png.data })
console.error(`detect ${Date.now() - t0} ms  thickness=${d.wallThickness} walls=${d.walls.length} windows=${d.windows.length} doors=${d.doors.length} rooms=${d.rooms.length} ppmFromDoors=${d.ppmFromDoors?.toFixed(1)}`)
writeFileSync(process.argv[3], JSON.stringify(d))
