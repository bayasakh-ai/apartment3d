import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs'
import fs from 'fs'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 1000, height: 700 } })
p.on('pageerror', e => console.log('ERR', e.message))
await p.goto('http://localhost:4173/?perf#/p/sample/3d'); await p.waitForTimeout(15000)
const n = await p.evaluate(() => {
  const out = []
  window.__scene.updateMatrixWorld(true)
  const roles = ['slab', 'wall', 'glass', 'frame', 'balcony', 'rail', 'railglass']
  window.__scene.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.geometry.attributes.position.count < 3) return
    const g = o.geometry, isInst = !!o.isInstancedMesh
    if (!isInst && g.type === 'PlaneGeometry') return
    const sib = isInst ? o.parent.children.filter(c => c.isInstancedMesh) : []
    const role = isInst ? roles[sib.indexOf(o)] : 'roof'
    out.push({ o, meta: { role, lobby: isInst && sib.length === 4, bidx: 0, type: g.type, color: o.material.color?.getHexString(), nv: g.attributes.position.count,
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
    return { pos: e(f), uvs: uv, idx: g.index ? e(Uint32Array.from(g.index.array)) : null }
  }, i)
  list.push({ ...n[i], ...d })
}
fs.writeFileSync('/home/claude/ext/site.json', JSON.stringify(list))
for (const x of n) console.log(x.role, x.lobby, x.type, x.inst.length, x.nv, x.color, x.uv)
await b.close()
