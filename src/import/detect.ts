// Detects walls, windows, doors and rooms in a clean (CAD-style) floor-plan image.
// Conventions the detector understands (common in exported plans):
//   walls   = dark gray / black thick strokes
//   windows = blue strokes on the wall line
//   doors   = orange (or red) swing arcs
// Everything is returned in image pixels; the caller converts to meters with a scale.

export type Px = { x0: number; y0: number; x1: number; y1: number } // inclusive-exclusive box
export type DetectedWindow = Px & { axis: 'h' | 'v' }
export type DetectedDoor = Px & { radius: number }
export type DetectedRoom = { id: string; rects: Px[]; area: number; cx: number; cy: number; bbox: Px; touchesWindow: boolean }

export type Analysis = {
  width: number
  height: number
  wallThickness: number
  walls: Px[]
  windows: DetectedWindow[]
  doors: DetectedDoor[]
  /** suggested pixels per meter, from door sizes (assumes ~0.85 m leaves) */
  ppmFromDoors: number | null
  /** per-pixel class (0 empty, 1 wall, 2 window, 3 door) */
  cls: Uint8Array
}
export type Detection = Omit<Analysis, 'cls'> & { rooms: DetectedRoom[] }

/** A user-drawn line that closes an opening so rooms split there (pixels). */
export type Barrier = { x0: number; y0: number; x1: number; y1: number }

type Img = { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

const DARK = 1
const BLUE = 2
const ORANGE = 3

function classify(img: Img): Uint8Array {
  const { width: w, height: h, data } = img
  const out = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4]
    const g = data[i * 4 + 1]
    const b = data[i * 4 + 2]
    const a = data[i * 4 + 3]
    if (a < 128) continue
    const mx = Math.max(r, g, b)
    const mn = Math.min(r, g, b)
    if (mx < 120 && mx - mn < 40) out[i] = DARK
    else if (b > 150 && b - r > 45 && b >= g) out[i] = BLUE
    else if (r > 170 && r - b > 90 && g < r - 30) out[i] = ORANGE
  }
  return out
}

/** Most common short run length of dark pixels = wall thickness. */
function estimateThickness(cls: Uint8Array, w: number, h: number): number {
  const hist = new Map<number, number>()
  const add = (len: number) => {
    if (len >= 4 && len <= 60) hist.set(len, (hist.get(len) ?? 0) + len)
  }
  for (let y = 0; y < h; y += 2) {
    let run = 0
    for (let x = 0; x <= w; x++) {
      if (x < w && cls[y * w + x] === DARK) run++
      else {
        add(run)
        run = 0
      }
    }
  }
  for (let x = 0; x < w; x += 2) {
    let run = 0
    for (let y = 0; y <= h; y++) {
      if (y < h && cls[y * w + x] === DARK) run++
      else {
        add(run)
        run = 0
      }
    }
  }
  let best = 12
  let bestV = -1
  // smooth over ±1 so a wobbly 13/14/15 px stroke still gives one peak
  for (const [len] of hist) {
    const v = (hist.get(len - 1) ?? 0) + (hist.get(len) ?? 0) + (hist.get(len + 1) ?? 0)
    if (v > bestV) {
      bestV = v
      best = len
    }
  }
  return best
}

/**
 * Find axis-aligned bars of `label` pixels: horizontal runs at least `minLen` long,
 * stacked over consecutive rows. Returns boxes whose short side is within [tMin, tMax].
 */
function bars(cls: Uint8Array, w: number, h: number, label: number, vertical: boolean, minLen: number, tMin: number, tMax: number): Px[] {
  const W = vertical ? h : w // length of a scan line
  const H = vertical ? w : h // number of scan lines
  const at = (u: number, v: number) => (vertical ? cls[u * w + v] : cls[v * w + u]) // u along line, v = line index
  type Active = { a: number; b: number; start: number; last: number; sa: number; sb: number; n: number }
  let active: Active[] = []
  const done: { a: number; b: number; start: number; end: number }[] = []
  const tolerance = Math.max(3, Math.round(tMin / 2))

  for (let v = 0; v <= H; v++) {
    const runs: [number, number][] = []
    if (v < H) {
      let s = -1
      let gap = 0
      for (let u = 0; u <= W; u++) {
        const on = u < W && at(u, v) === label
        if (on) {
          if (s < 0) s = u
          gap = 0
        } else if (s >= 0) {
          gap++
          if (gap > 2 || u === W) {
            const e = u - gap + 1
            if (e - s >= minLen) runs.push([s, e])
            s = -1
            gap = 0
          }
        }
      }
    }
    const next: Active[] = []
    const used = new Set<number>()
    for (const act of active) {
      let hit = -1
      for (let i = 0; i < runs.length; i++) {
        if (used.has(i)) continue
        const [s, e] = runs[i]
        if (Math.abs(s - act.a) <= tolerance && Math.abs(e - act.b) <= tolerance) {
          hit = i
          break
        }
      }
      if (hit >= 0) {
        used.add(hit)
        const [s, e] = runs[hit]
        next.push({ ...act, last: v, sa: act.sa + s, sb: act.sb + e, n: act.n + 1 })
      } else if (v - act.last <= 1) {
        next.push(act) // allow a 1-line gap
      } else {
        done.push({ a: Math.round(act.sa / act.n), b: Math.round(act.sb / act.n), start: act.start, end: act.last + 1 })
      }
    }
    runs.forEach(([s, e], i) => {
      if (!used.has(i)) next.push({ a: s, b: e, start: v, last: v, sa: s, sb: e, n: 1 })
    })
    active = next
  }
  for (const act of active) done.push({ a: Math.round(act.sa / act.n), b: Math.round(act.sb / act.n), start: act.start, end: act.last + 1 })

  const out: Px[] = []
  for (const d of done) {
    const t = d.end - d.start
    if (t < tMin || t > tMax) continue
    out.push(vertical ? { x0: d.start, x1: d.end, y0: d.a, y1: d.b } : { x0: d.a, x1: d.b, y0: d.start, y1: d.end })
  }
  return out
}

/** 4-connected components of pixels matching `pred`; returns bounding boxes and pixel counts. */
function components(w: number, h: number, pred: (i: number) => boolean) {
  const seen = new Uint8Array(w * h)
  const stack = new Int32Array(w * h)
  const out: { box: Px; count: number; pixels: Int32Array | null }[] = []
  for (let i0 = 0; i0 < w * h; i0++) {
    if (seen[i0] || !pred(i0)) continue
    let sp = 0
    stack[sp++] = i0
    seen[i0] = 1
    let x0 = w, y0 = h, x1 = 0, y1 = 0, count = 0
    while (sp) {
      const i = stack[--sp]
      const x = i % w
      const y = (i - x) / w
      count++
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      if (x > 0 && !seen[i - 1] && pred(i - 1)) { seen[i - 1] = 1; stack[sp++] = i - 1 }
      if (x < w - 1 && !seen[i + 1] && pred(i + 1)) { seen[i + 1] = 1; stack[sp++] = i + 1 }
      if (y > 0 && !seen[i - w] && pred(i - w)) { seen[i - w] = 1; stack[sp++] = i - w }
      if (y < h - 1 && !seen[i + w] && pred(i + w)) { seen[i + w] = 1; stack[sp++] = i + w }
    }
    out.push({ box: { x0, y0, x1: x1 + 1, y1: y1 + 1 }, count, pixels: null })
  }
  return out
}

function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  // separable square dilation
  const tmp = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    let last = -1e9
    for (let x = 0; x < w; x++) if (mask[y * w + x]) last = x; else if (x - last <= r) tmp[y * w + x] = 1
    last = 1e9
    for (let x = w - 1; x >= 0; x--) if (mask[y * w + x]) { last = x; tmp[y * w + x] = 1 } else if (last - x <= r) tmp[y * w + x] = 1
  }
  const out = new Uint8Array(w * h)
  for (let x = 0; x < w; x++) {
    let last = -1e9
    for (let y = 0; y < h; y++) if (tmp[y * w + x]) last = y; else if (y - last <= r) out[y * w + x] = 1
    last = 1e9
    for (let y = h - 1; y >= 0; y--) if (tmp[y * w + x]) { last = y; out[y * w + x] = 1 } else if (last - y <= r) out[y * w + x] = 1
  }
  return out
}

/** Split a region mask into horizontal-run rectangles merged down the rows (for floor meshes). */
function regionRects(labels: Int32Array, id: number, box: Px, w: number): Px[] {
  type A = { a: number; b: number; y0: number }
  let active: A[] = []
  const out: Px[] = []
  for (let y = box.y0; y <= box.y1; y++) {
    const runs: [number, number][] = []
    if (y < box.y1) {
      let s = -1
      for (let x = box.x0; x <= box.x1; x++) {
        const on = x < box.x1 && labels[y * w + x] === id
        if (on && s < 0) s = x
        if (!on && s >= 0) {
          runs.push([s, x])
          s = -1
        }
      }
    }
    const next: A[] = []
    const used = new Set<number>()
    for (const act of active) {
      const i = runs.findIndex(([s, e], k) => !used.has(k) && Math.abs(s - act.a) <= 2 && Math.abs(e - act.b) <= 2)
      if (i >= 0) {
        used.add(i)
        next.push(act)
      } else out.push({ x0: act.a, x1: act.b, y0: act.y0, y1: y })
    }
    runs.forEach(([s, e], k) => {
      if (!used.has(k)) next.push({ a: s, b: e, y0: y })
    })
    active = next
  }
  return out.filter((r) => (r.x1 - r.x0) * (r.y1 - r.y0) > 4)
}

/** Heavy pass: classify pixels, find walls, windows and doors. Run once per image. */
export function analyzePlan(img: Img): Analysis {
  const { width: w, height: h } = img
  const cls = classify(img)
  const t = estimateThickness(cls, w, h)

  // ---- walls: thick dark bars in both directions ----
  const minLen = Math.round(t * 1.2)
  const tMin = Math.max(3, Math.round(t * 0.6))
  const tMax = Math.round(t * 1.9)
  const walls = [...bars(cls, w, h, DARK, false, minLen, tMin, tMax), ...bars(cls, w, h, DARK, true, minLen, tMin, tMax)]

  // ---- windows: blue components, oriented by aspect ----
  const blueMask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) if (cls[i] === BLUE) blueMask[i] = 1
  const blueD = dilate(blueMask, w, h, 2)
  const windows: DetectedWindow[] = []
  for (const c of components(w, h, (i) => blueD[i] === 1)) {
    const bw = c.box.x1 - c.box.x0
    const bh = c.box.y1 - c.box.y0
    if (Math.max(bw, bh) < t * 2) continue
    const axis = bw >= bh ? 'h' : 'v'
    // centre the window on the wall line with wall thickness
    if (axis === 'h') {
      const cy = (c.box.y0 + c.box.y1) / 2
      windows.push({ axis, x0: c.box.x0, x1: c.box.x1, y0: Math.round(cy - t / 2), y1: Math.round(cy + t / 2) })
    } else {
      const cx = (c.box.x0 + c.box.x1) / 2
      windows.push({ axis, y0: c.box.y0, y1: c.box.y1, x0: Math.round(cx - t / 2), x1: Math.round(cx + t / 2) })
    }
  }

  // ---- doors: orange components; the swing radius ≈ leaf width ----
  const orangeMask = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) if (cls[i] === ORANGE) orangeMask[i] = 1
  const orangeD = dilate(orangeMask, w, h, 2)
  const doors: DetectedDoor[] = []
  for (const c of components(w, h, (i) => orangeD[i] === 1)) {
    const bw = c.box.x1 - c.box.x0
    const bh = c.box.y1 - c.box.y0
    if (Math.max(bw, bh) < t * 1.5) continue
    doors.push({ ...c.box, radius: Math.min(bw, bh) })
  }
  let ppmFromDoors: number | null = null
  if (doors.length) {
    const radii = doors.map((d) => d.radius).sort((a, b) => a - b)
    const median = radii[Math.floor(radii.length / 2)]
    ppmFromDoors = median / 0.85
  }

  return { width: w, height: h, wallThickness: t, walls, windows, doors, ppmFromDoors, cls }
}

function drawLine(mask: Uint8Array, w: number, h: number, b: Barrier, r: number) {
  const len = Math.hypot(b.x1 - b.x0, b.y1 - b.y0)
  const steps = Math.max(1, Math.ceil(len))
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(b.x0 + ((b.x1 - b.x0) * s) / steps)
    const y = Math.round(b.y0 + ((b.y1 - b.y0) * s) / steps)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx
        const yy = y + dy
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) mask[yy * w + xx] = 1
      }
  }
}

/** Fast pass: rooms = free space enclosed by walls, windows, door swings and user barriers. */
export function findRooms(a: Analysis, barriers: Barrier[] = []): DetectedRoom[] {
  const { width: w, height: h, cls, walls, windows, wallThickness: t } = a
  const barrier = new Uint8Array(w * h)
  for (const r of walls) for (let y = r.y0; y < r.y1; y++) barrier.fill(1, y * w + r.x0, y * w + r.x1)
  for (let i = 0; i < w * h; i++) if (cls[i] !== 0) barrier[i] = 1
  for (const b of barriers) drawLine(barrier, w, h, b, Math.max(2, Math.round(t / 3)))
  const barrierD = dilate(barrier, w, h, 2)
  const free = (i: number) => barrierD[i] === 0
  const comps = components(w, h, free)
  // label pass so we can cut regions into rects
  const labels = new Int32Array(w * h).fill(-1)
  {
    const stack = new Int32Array(w * h)
    let id = 0
    for (const c of comps) {
      // find a seed inside the box
      let seed = -1
      for (let y = c.box.y0; y < c.box.y1 && seed < 0; y++)
        for (let x = c.box.x0; x < c.box.x1; x++) {
          const i = y * w + x
          if (free(i) && labels[i] === -1) {
            seed = i
            break
          }
        }
      if (seed < 0) {
        id++
        continue
      }
      let sp = 0
      stack[sp++] = seed
      labels[seed] = id
      while (sp) {
        const i = stack[--sp]
        const x = i % w
        const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]
        for (const j of nb) if (j >= 0 && j < w * h && labels[j] === -1 && free(j)) { labels[j] = id; stack[sp++] = j }
      }
      id++
    }
  }
  const minRoomPx = (t * 6) ** 2 // ignore door-swing pockets and slivers
  const winBoxes = windows.map((q) => ({ x0: q.x0 - t, y0: q.y0 - t, x1: q.x1 + t, y1: q.y1 + t }))
  const rooms: DetectedRoom[] = []
  comps.forEach((c, id) => {
    const b = c.box
    const touchesBorder = b.x0 <= 1 || b.y0 <= 1 || b.x1 >= w - 1 || b.y1 >= h - 1
    if (touchesBorder || c.count < minRoomPx) return
    let sx = 0, sy = 0
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) if (labels[y * w + x] === id) { sx += x; sy += y }
    const touchesWindow = winBoxes.some((q) => q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0)
    rooms.push({ id: `r${rooms.length + 1}`, rects: regionRects(labels, id, b, w), area: c.count, cx: sx / c.count, cy: sy / c.count, bbox: b, touchesWindow })
  })
  return rooms
}

export function detectPlan(img: Img, barriers: Barrier[] = []): Detection {
  const a = analyzePlan(img)
  const rooms = findRooms(a, barriers)
  const { cls: _cls, ...rest } = a
  void _cls
  return { ...rest, rooms }
}
