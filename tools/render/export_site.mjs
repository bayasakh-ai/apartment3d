import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs'
import fs from 'fs'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 1000, height: 700 } })
p.on('pageerror', e => console.log('ERR', e.message))
await p.goto('http://localhost:4173/?perf#/p/sample/3d'); await p.waitForTimeout(15000)
const n = await p.evaluate(() => {
  const out = []
  window.__scene.updateMatrixWorld(true)
  window.__maps = {}
  const roles = ['slab', 'wall', 'glass', 'frame', 'railGlass', 'dark', 'led', 'glow', 'pane', 'sign', 'signBody']
  window.__scene.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.geometry.attributes.position.count < 3) return
    const g = o.geometry, isInst = !!o.isInstancedMesh
    if (!isInst && g.type === 'PlaneGeometry' && o.material.name !== 'sign') return
    // only our own buildings: named facade materials, or a roof beside them
    const named = roles.includes(o.material.name), roof = !isInst && o.parent.children.some(c => c !== o && roles.includes(c.material?.name))
    if (!named && !roof) return
    if (o.material.name === 'wall' && o.material.map) window.__maps[o.material.vertexColors ? 'k' : o.material.map.uuid] = o.material.map.image.toDataURL()
    if (o.material.name === 'railGlass') window.__bars = o.material.map.image.toDataURL()
    out.push({ o, meta: { role: o.material.name || 'roof', kids: !!o.material.vertexColors, bidx: 0, type: g.type, color: o.material.color?.getHexString(), nv: g.attributes.position.count,
      inst: isInst ? Array.from({ length: o.count }, (_, i) => Array.from(o.instanceMatrix.array.slice(i * 16, i * 16 + 16))) : [[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]], world: o.matrixWorld.elements.slice(), uv: !!g.attributes.uv } })
  })
  window.__out = out
  return out.map(x => x.meta)
})
const list = []
for (let i = 0; i < n.length; i++) {
  const d = await p.evaluate(i => {
    const g = window.__out[i].o.geometry
    const e = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s) }
    const at = g.attributes.position, c = at.count, f = new Float32Array(c * 3)
    for (let k = 0; k < c; k++) { f[k*3] = at.getX(k); f[k*3+1] = at.getY(k); f[k*3+2] = at.getZ(k) }
    let uv = null
    if (g.attributes.uv) { const t = new Float32Array(c * 2); for (let k = 0; k < c; k++) { t[k*2] = g.attributes.uv.getX(k); t[k*2+1] = g.attributes.uv.getY(k) } uv = e(t) }
    return { pos: e(f), uvs: uv, col: g.attributes.color ? e(new Float32Array(g.attributes.color.array)) : null, idx: g.index ? e(Uint32Array.from(g.index.array)) : null }
  }, i)
  list.push({ ...n[i], ...d })
}
fs.writeFileSync('/home/claude/ext/site.json', JSON.stringify(list))
const maps = await p.evaluate(() => [Object.values(window.__maps), window.__bars])
maps[0].forEach((m, i) => fs.writeFileSync(`/home/claude/ext/panel${i}.png`, Buffer.from(m.split(',')[1], 'base64')))
fs.writeFileSync('/home/claude/ext/bars.png', Buffer.from(maps[1].split(',')[1], 'base64'))
console.log('maps', maps[0].length)
for (const x of n) console.log(x.role, x.kids, x.type, x.inst.length, x.nv, x.color, x.uv)
// the courtyard: flat parts with their pictures, everything standing with vertex colours, and the planting
const yard = await p.evaluate(() => {
  const e = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s) }
  const out = []
  window.__scene.traverse(o => {
    const role = o.material?.name?.match(/^yard (asphalt|path|walk|grass|rubber|solid|bulb)$/)?.[1]
    if (!role) return
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    out.push({ role, pos: e(new Float32Array(g.attributes.position.array)), uv: g.attributes.uv ? e(new Float32Array(g.attributes.uv.array)) : null, col: g.attributes.color ? e(new Float32Array(g.attributes.color.array)) : null,
      repeat: o.material.map?.repeat.x, map: o.material.map?.image.toDataURL().split(',')[1] })
  })
  return out
})
// the planting list comes straight from the site's own layout file
const { build } = await import('/home/claude/apartment3d/node_modules/esbuild/lib/main.js')
await build({ entryPoints: ['/home/claude/apartment3d/src/scene/yardLayout.ts'], bundle: true, format: 'esm', outfile: '/tmp/yardLayout.mjs' })
const L = await import('/tmp/yardLayout.mjs')
fs.writeFileSync('/home/claude/ext/yard.json', JSON.stringify({ parts: yard, plants: [...L.TREES, ...L.SHRUBS], clear: [L.DRIVE, ...L.LAWNS], fountain: L.FOUNTAIN }))
console.log('yard', yard.map(y => y.role).join(' '), L.TREES.length, L.SHRUBS.length)
await b.close()
