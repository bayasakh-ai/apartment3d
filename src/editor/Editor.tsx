import { VIEWER } from '../route'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Room } from '../data/types'
import {
  EMPTY_DOC,
  ROOM_KINDS,
  cm,
  edgeCandidates,
  loadDoc,
  round,
  saveDoc,
  snap,
  snapOpening,
  toTypeScript,
  toUnitType,
  uid,
  warnings,
  type EditorDoc,
  type WindowSide,
} from './model'
import { Preview } from './Preview'
import './editor.css'

type Tool = 'select' | 'pan' | 'scale' | 'room' | 'door' | 'window'
type Pt = { x: number; y: number }
type Sel = { type: 'room' | 'opening'; id: string } | null
type Img = { url: string; w: number; h: number }

const GRID = 0.05 // 5 cm
const KIND_FILL: Record<Room['kind'], string> = {
  living: '#e0a96d',
  bedroom: '#9cc3e6',
  kitchen: '#b9e08c',
  bath: '#8fe0d6',
  hall: '#c9b8e8',
}
const TOOLS: { id: Tool; label: string; key: string; hint: string }[] = [
  { id: 'select', label: 'Select', key: 'V', hint: 'Click to select, drag a room to move it. Drag empty space to pan.' },
  { id: 'pan', label: 'Pan', key: 'H', hint: 'Drag to move the view. Scroll to zoom anywhere.' },
  { id: 'scale', label: 'Scale', key: 'S', hint: 'Click both ends of a dimension you know (e.g. a 5.00 m wall), then type its real length.' },
  { id: 'room', label: 'Room', key: 'R', hint: 'Drag a rectangle over a room. Edges snap to other rooms.' },
  { id: 'door', label: 'Door', key: 'D', hint: 'Drag along a wall where the door opening is.' },
  { id: 'window', label: 'Window', key: 'W', hint: 'Drag along a wall where the window is.' },
]
const IMG_KEY = 'apt3d-editor-img'

function distToSeg(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

export function Editor() {
  const [doc, setDoc] = useState<EditorDoc>(loadDoc)
  const history = useRef<EditorDoc[]>([])
  const [img, setImg] = useState<Img | null>(null)
  const [tool, setTool] = useState<Tool>('room')
  const [sel, setSel] = useState<Sel>(null)
  const [view, setView] = useState({ tx: 40, ty: 40, zoom: 60 }) // zoom = screen px per meter
  const [draft, setDraft] = useState<{ a: Pt; b: Pt } | null>(null)
  const [scalePts, setScalePts] = useState<Pt[]>([])
  const [scaleLen, setScaleLen] = useState('')
  const [toast, setToast] = useState('')
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ mode: 'pan' | 'draw' | 'move'; start: Pt; screen: Pt; view: typeof view; room?: Room } | null>(null)

  // persist
  useEffect(() => saveDoc(doc), [doc])
  useEffect(() => {
    try {
      const raw = localStorage.getItem(IMG_KEY)
      if (raw) setImg(JSON.parse(raw))
    } catch {
      /* ignore */
    }
  }, [])

  const commit = useCallback((next: EditorDoc | ((d: EditorDoc) => EditorDoc)) => {
    setDoc((cur) => {
      history.current.push(cur)
      if (history.current.length > 100) history.current.shift()
      return typeof next === 'function' ? next(cur) : next
    })
  }, [])
  const undo = useCallback(() => {
    const prev = history.current.pop()
    if (prev) setDoc(prev)
  }, [])

  const flash = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2200)
  }

  const unit = useMemo(() => toUnitType(doc), [doc])
  const warns = useMemo(() => warnings(doc, unit), [doc, unit])
  const totalArea = doc.roomsList.reduce((s, r) => s + r.w * r.d, 0)
  const selRoom = sel?.type === 'room' ? doc.roomsList.find((r) => r.id === sel.id) : undefined
  const selOpening = sel?.type === 'opening' ? doc.openings.find((o) => o.id === sel.id) : undefined

  // ---------- coordinates ----------
  const toWorld = (e: { clientX: number; clientY: number }): Pt => {
    const r = svgRef.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left - view.tx) / view.zoom, y: (e.clientY - r.top - view.ty) / view.zoom }
  }
  const tol = 10 / view.zoom // 10 screen px in meters

  const fit = useCallback(() => {
    const svg = svgRef.current
    if (!svg) return
    const r = svg.getBoundingClientRect()
    let box = { x: 0, y: 0, w: 10, h: 8 }
    if (img) box = { x: 0, y: 0, w: img.w / doc.ppm, h: img.h / doc.ppm }
    else if (doc.roomsList.length) {
      const xs = doc.roomsList.flatMap((q) => [q.x, q.x + q.w])
      const ys = doc.roomsList.flatMap((q) => [q.y, q.y + q.d])
      box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
    }
    const zoom = Math.min((r.width - 60) / box.w, (r.height - 60) / box.h)
    setView({ zoom, tx: (r.width - box.w * zoom) / 2 - box.x * zoom, ty: (r.height - box.h * zoom) / 2 - box.y * zoom })
  }, [img, doc.ppm, doc.roomsList])

  // fit once the new image is in state (fit needs the new size)
  const pendingFit = useRef(false)
  useEffect(() => {
    if (pendingFit.current && img) {
      pendingFit.current = false
      fit()
    }
  }, [img, fit])

  // ---------- image ----------
  const onImage = (file: File) => {
    if (file.type === 'application/pdf') {
      flash('PDF is not supported yet: export the page as PNG or JPG first.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const url = String(reader.result)
      const im = new Image()
      im.onload = () => {
        const next = { url, w: im.naturalWidth, h: im.naturalHeight }
        setImg(next)
        try {
          localStorage.setItem(IMG_KEY, JSON.stringify(next))
        } catch {
          /* too big to keep, fine */
        }
        setTool('scale')
        flash('Image loaded. Now set the scale on a known dimension.')
        pendingFit.current = true
      }
      im.src = url
    }
    reader.readAsDataURL(file)
  }

  const applyScale = () => {
    const L = parseFloat(scaleLen.replace(',', '.'))
    if (scalePts.length !== 2 || !(L > 0)) return
    const d = Math.hypot(scalePts[1].x - scalePts[0].x, scalePts[1].y - scalePts[0].y)
    const k = L / d // multiply every stored length by k
    commit((cur) => ({
      ...cur,
      ppm: cur.ppm / k,
      scaled: true,
      roomsList: cur.roomsList.map((r) => ({ ...r, x: cm(r.x * k), y: cm(r.y * k), w: cm(r.w * k), d: cm(r.d * k) })),
      openings: cur.openings.map((o) => ({ ...o, at: cm(o.at * k), from: cm(o.from * k), to: cm(o.to * k) })),
    }))
    setView((v) => ({ ...v, zoom: v.zoom / k, tx: v.tx, ty: v.ty }))
    setScalePts([])
    setScaleLen('')
    setTool('room')
    flash(`Scale set. Now draw the rooms.`)
  }

  // ---------- hit testing ----------
  const hit = (p: Pt): Sel => {
    for (const o of doc.openings) {
      const a = o.axis === 'h' ? { x: o.from, y: o.at } : { x: o.at, y: o.from }
      const b = o.axis === 'h' ? { x: o.to, y: o.at } : { x: o.at, y: o.to }
      if (distToSeg(p, a, b) < tol) return { type: 'opening', id: o.id }
    }
    const inside = doc.roomsList.filter((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.d)
    inside.sort((a, b) => a.w * a.d - b.w * b.d)
    return inside[0] ? { type: 'room', id: inside[0].id } : null
  }

  // ---------- pointer ----------
  const onDown = (e: React.PointerEvent) => {
    if (e.button === 1 || e.button === 2) {
      drag.current = { mode: 'pan', start: toWorld(e), screen: { x: e.clientX, y: e.clientY }, view }
      ;(e.target as Element).setPointerCapture?.(e.pointerId)
      return
    }
    const p = toWorld(e)
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    if (tool === 'pan') {
      drag.current = { mode: 'pan', start: p, screen: { x: e.clientX, y: e.clientY }, view }
    } else if (tool === 'scale') {
      setScalePts((pts) => (pts.length >= 2 ? [p] : [...pts, p]))
    } else if (tool === 'select') {
      const h = hit(p)
      setSel(h)
      if (h?.type === 'room') {
        const room = doc.roomsList.find((r) => r.id === h.id)!
        history.current.push(doc)
        drag.current = { mode: 'move', start: p, screen: { x: e.clientX, y: e.clientY }, view, room }
      } else if (!h) {
        drag.current = { mode: 'pan', start: p, screen: { x: e.clientX, y: e.clientY }, view }
      }
    } else {
      const { xs, ys } = edgeCandidates(doc.roomsList)
      const a = tool === 'room' ? { x: snap(p.x, xs, tol, GRID), y: snap(p.y, ys, tol, GRID) } : p
      drag.current = { mode: 'draw', start: a, screen: { x: e.clientX, y: e.clientY }, view }
      setDraft({ a, b: a })
    }
  }

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (d.mode === 'pan') {
      setView({ ...d.view, tx: d.view.tx + e.clientX - d.screen.x, ty: d.view.ty + e.clientY - d.screen.y })
      return
    }
    const p = toWorld(e)
    if (d.mode === 'draw') {
      if (tool === 'room') {
        const { xs, ys } = edgeCandidates(doc.roomsList)
        setDraft({ a: d.start, b: { x: snap(p.x, xs, tol, GRID), y: snap(p.y, ys, tol, GRID) } })
      } else setDraft({ a: d.start, b: p })
      return
    }
    if (d.mode === 'move' && d.room) {
      const r = d.room
      const { xs, ys } = edgeCandidates(doc.roomsList, r.id)
      const nx = r.x + (p.x - d.start.x)
      const ny = r.y + (p.y - d.start.y)
      const sx1 = snap(nx, xs, tol, GRID)
      const sx2 = snap(nx + r.w, xs, tol, GRID) - r.w
      const sy1 = snap(ny, ys, tol, GRID)
      const sy2 = snap(ny + r.d, ys, tol, GRID) - r.d
      const x = Math.abs(sx1 - nx) <= Math.abs(sx2 - nx) ? sx1 : sx2
      const y = Math.abs(sy1 - ny) <= Math.abs(sy2 - ny) ? sy1 : sy2
      setDoc((cur) => ({ ...cur, roomsList: cur.roomsList.map((q) => (q.id === r.id ? { ...q, x: cm(x), y: cm(y) } : q)) }))
    }
  }

  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (!d || d.mode !== 'draw' || !draft) return
    const { a, b } = draft
    setDraft(null)
    if (tool === 'room') {
      const x = Math.min(a.x, b.x)
      const y = Math.min(a.y, b.y)
      const w = Math.abs(b.x - a.x)
      const h = Math.abs(b.y - a.y)
      if (w < 0.5 || h < 0.5) return
      const n = doc.roomsList.length + 1
      const room: Room = { id: `r${uid()}`, name: `Room ${n}`, kind: n === 1 ? 'living' : 'bedroom', x: cm(x), y: cm(y), w: cm(w), d: cm(h) }
      commit((cur) => ({ ...cur, roomsList: [...cur.roomsList, room] }))
      setSel({ type: 'room', id: room.id })
    } else if (tool === 'door' || tool === 'window') {
      const o = snapOpening(doc.roomsList, a, b, Math.max(tol * 2, 0.4))
      if (!o) {
        flash('Drag along a room edge to place it.')
        return
      }
      const op = { id: `o${uid()}`, kind: tool, ...o }
      commit((cur) => ({ ...cur, openings: [...cur.openings, op] }))
      setSel({ type: 'opening', id: op.id })
    }
  }

  const onWheel = (e: React.WheelEvent) => {
    const r = svgRef.current!.getBoundingClientRect()
    const sx = e.clientX - r.left
    const sy = e.clientY - r.top
    const k = Math.exp(-e.deltaY * 0.0015)
    setView((v) => {
      const zoom = Math.min(Math.max(v.zoom * k, 5), 800)
      const kk = zoom / v.zoom
      return { zoom, tx: sx - (sx - v.tx) * kk, ty: sy - (sy - v.ty) * kk }
    })
  }

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
        return
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel) {
        commit((cur) => ({
          ...cur,
          roomsList: cur.roomsList.filter((r) => r.id !== sel.id),
          openings: cur.openings.filter((o) => o.id !== sel.id),
        }))
        setSel(null)
        return
      }
      if (e.key === 'Escape') {
        setSel(null)
        setScalePts([])
        setDraft(null)
        return
      }
      const t = TOOLS.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
      if (t && !e.ctrlKey && !e.metaKey) setTool(t.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sel, commit, undo])

  // ---------- editing helpers ----------
  const updateRoom = (id: string, patch: Partial<Room>) =>
    commit((cur) => ({ ...cur, roomsList: cur.roomsList.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  const updateOpening = (id: string, patch: Partial<EditorDoc['openings'][number]>) =>
    commit((cur) => ({ ...cur, openings: cur.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) }))
  const del = () => {
    if (!sel) return
    commit((cur) => ({ ...cur, roomsList: cur.roomsList.filter((r) => r.id !== sel.id), openings: cur.openings.filter((o) => o.id !== sel.id) }))
    setSel(null)
  }
  const num = (v: string) => cm(parseFloat(v.replace(',', '.')) || 0)

  const download = () => {
    if (!unit) return
    const blob = new Blob([JSON.stringify(unit, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `unit-${unit.id}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const copyTs = async () => {
    if (!unit) return
    try {
      await navigator.clipboard.writeText(toTypeScript(unit))
      flash('Copied. Paste it into src/data/unitTypes.ts')
    } catch {
      flash('Clipboard blocked by the browser. Use Download JSON instead.')
    }
  }
  const saveProject = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `trace-${doc.unitId}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const openProject = (file: File) => {
    file.text().then((t) => {
      try {
        const parsed = JSON.parse(t) as Partial<EditorDoc>
        if (!Array.isArray(parsed.roomsList)) throw new Error('not a tracing file')
        commit({ ...EMPTY_DOC, ...parsed } as EditorDoc)
        setSel(null)
        flash('Tracing opened.')
      } catch {
        flash('That file is not a tracing saved from this editor.')
      }
    })
  }

  // ---------- render ----------
  const hint = TOOLS.find((t) => t.id === tool)!.hint
  const sw = 1 / view.zoom // 1 screen px in meters
  const imgW = img ? img.w / doc.ppm : 0
  const imgH = img ? img.h / doc.ppm : 0

  return (
    <div className="editor">
      <header className="ed-top">
        <a href={VIEWER} className="ed-back">
          ← Viewer
        </a>
        <b>Plan tracer</b>
        <div className="ed-tools">
          {TOOLS.map((t) => (
            <button key={t.id} className={tool === t.id ? 'on' : ''} onClick={() => setTool(t.id)} title={`${t.label} (${t.key})`}>
              {t.label}
              <kbd>{t.key}</kbd>
            </button>
          ))}
        </div>
        <button onClick={undo} title="Undo (Ctrl+Z)">
          Undo
        </button>
        <button onClick={fit}>Fit</button>
      </header>

      <main className="ed-canvas">
        <svg
          ref={svgRef}
          className={`tool-${tool}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onWheel={onWheel}
          onContextMenu={(e) => e.preventDefault()}
        >
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.zoom})`}>
            {img && <image href={img.url} x={0} y={0} width={imgW} height={imgH} opacity={doc.imageOpacity} preserveAspectRatio="none" />}

            {doc.roomsList.map((r) => {
              const on = sel?.id === r.id
              return (
                <g key={r.id}>
                  <rect
                    x={r.x}
                    y={r.y}
                    width={r.w}
                    height={r.d}
                    fill={KIND_FILL[r.kind]}
                    fillOpacity={on ? 0.55 : 0.32}
                    stroke={on ? '#ffffff' : '#20242a'}
                    strokeWidth={on ? 2.5 : 1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                  <text x={r.x + r.w / 2} y={r.y + r.d / 2} fontSize={13 * sw} textAnchor="middle" className="ed-label">
                    {r.name}
                  </text>
                  <text x={r.x + r.w / 2} y={r.y + r.d / 2 + 15 * sw} fontSize={11 * sw} textAnchor="middle" className="ed-label sub">
                    {r.w.toFixed(2)} × {r.d.toFixed(2)} m · {(r.w * r.d).toFixed(1)} м²
                  </text>
                </g>
              )
            })}

            {doc.openings.map((o) => {
              const [x1, y1, x2, y2] = o.axis === 'h' ? [o.from, o.at, o.to, o.at] : [o.at, o.from, o.at, o.to]
              const on = sel?.id === o.id
              return (
                <line
                  key={o.id}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={o.kind === 'door' ? '#ff9f43' : '#36a3ff'}
                  strokeWidth={on ? 9 : 6}
                  strokeLinecap="butt"
                  vectorEffect="non-scaling-stroke"
                />
              )
            })}

            {draft && tool === 'room' && (
              <rect
                x={Math.min(draft.a.x, draft.b.x)}
                y={Math.min(draft.a.y, draft.b.y)}
                width={Math.abs(draft.b.x - draft.a.x)}
                height={Math.abs(draft.b.y - draft.a.y)}
                fill="#ffffff"
                fillOpacity={0.15}
                stroke="#ffffff"
                strokeDasharray="6 4"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {draft && tool === 'room' && (
              <text x={Math.max(draft.a.x, draft.b.x)} y={Math.max(draft.a.y, draft.b.y) + 16 * sw} fontSize={12 * sw} className="ed-label" textAnchor="end">
                {Math.abs(draft.b.x - draft.a.x).toFixed(2)} × {Math.abs(draft.b.y - draft.a.y).toFixed(2)} m
              </text>
            )}
            {draft && (tool === 'door' || tool === 'window') && (
              <line x1={draft.a.x} y1={draft.a.y} x2={draft.b.x} y2={draft.b.y} stroke="#fff" strokeDasharray="5 4" strokeWidth={3} vectorEffect="non-scaling-stroke" />
            )}

            {scalePts.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={5 * sw} fill="#ff4d6d" />
            ))}
            {scalePts.length === 2 && (
              <line x1={scalePts[0].x} y1={scalePts[0].y} x2={scalePts[1].x} y2={scalePts[1].y} stroke="#ff4d6d" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            )}
          </g>
        </svg>
        <div className="ed-hint">{hint}</div>
        {!img && !doc.roomsList.length && (
          <label className="ed-drop">
            <input type="file" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && onImage(e.target.files[0])} />
            <b>Load a floor plan image</b>
            <span>PNG or JPG of one unit. You can also start drawing without an image.</span>
          </label>
        )}
        {toast && <div className="ed-toast">{toast}</div>}
      </main>

      <aside className="ed-side">
        {tool === 'scale' && (
          <section className="ed-card accent">
            <h4>Set scale</h4>
            {scalePts.length < 2 ? (
              <p>Click both ends of a dimension on the plan ({scalePts.length}/2).</p>
            ) : (
              <form
                className="ed-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  applyScale()
                }}
              >
                <input autoFocus placeholder="Real length, m" value={scaleLen} onChange={(e) => setScaleLen(e.target.value)} inputMode="decimal" />
                <button type="submit">Apply</button>
              </form>
            )}
          </section>
        )}

        <section className="ed-card">
          <h4>Unit</h4>
          <div className="ed-grid">
            <label>
              Type id
              <input value={doc.unitId} onChange={(e) => setDoc({ ...doc, unitId: e.target.value })} />
            </label>
            <label>
              Rooms (өрөө)
              <input type="number" min={1} value={doc.rooms} onChange={(e) => setDoc({ ...doc, rooms: +e.target.value })} />
            </label>
            <label className="span2">
              Name
              <input value={doc.unitName} onChange={(e) => setDoc({ ...doc, unitName: e.target.value })} />
            </label>
            <label className="span2">
              Window side (facade)
              <select value={doc.windowSide} onChange={(e) => commit({ ...doc, windowSide: e.target.value as WindowSide })}>
                <option value="top">Top of the plan</option>
                <option value="bottom">Bottom of the plan</option>
                <option value="left">Left of the plan</option>
                <option value="right">Right of the plan</option>
              </select>
            </label>
          </div>
        </section>

        <section className="ed-card">
          <h4>Plan image</h4>
          <label className="ed-file">
            <input type="file" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && onImage(e.target.files[0])} />
            {img ? 'Replace image' : 'Load image'}
          </label>
          {img && (
            <label className="ed-inline">
              Opacity
              <input type="range" min={0} max={1} step={0.05} value={doc.imageOpacity} onChange={(e) => setDoc({ ...doc, imageOpacity: +e.target.value })} />
            </label>
          )}
          <p className={doc.scaled ? 'ok' : 'warn'}>{doc.scaled ? `Scale: 1 m = ${doc.ppm.toFixed(1)} px` : 'Scale not set'}</p>
        </section>

        {selRoom && (
          <section className="ed-card">
            <h4>Room</h4>
            <div className="ed-grid">
              <label className="span2">
                Name
                <input value={selRoom.name} onChange={(e) => updateRoom(selRoom.id, { name: e.target.value })} />
              </label>
              <label className="span2">
                Kind
                <select value={selRoom.kind} onChange={(e) => updateRoom(selRoom.id, { kind: e.target.value as Room['kind'] })}>
                  {ROOM_KINDS.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {(['x', 'y', 'w', 'd'] as const).map((k) => (
                <label key={k}>
                  {{ x: 'X', y: 'Y', w: 'Width', d: 'Depth' }[k]} (m)
                  <input type="number" step={0.01} value={selRoom[k]} onChange={(e) => updateRoom(selRoom.id, { [k]: num(e.target.value) })} />
                </label>
              ))}
            </div>
            <button className="danger" onClick={del}>
              Delete room
            </button>
          </section>
        )}

        {selOpening && (
          <section className="ed-card">
            <h4>{selOpening.kind === 'door' ? 'Door' : 'Window'}</h4>
            <div className="ed-grid">
              <label className="span2">
                Kind
                <select value={selOpening.kind} onChange={(e) => updateOpening(selOpening.id, { kind: e.target.value as 'door' | 'window' })}>
                  <option value="door">door</option>
                  <option value="window">window</option>
                </select>
              </label>
              <label>
                From (m)
                <input type="number" step={0.01} value={selOpening.from} onChange={(e) => updateOpening(selOpening.id, { from: num(e.target.value) })} />
              </label>
              <label>
                To (m)
                <input type="number" step={0.01} value={selOpening.to} onChange={(e) => updateOpening(selOpening.id, { to: num(e.target.value) })} />
              </label>
            </div>
            <p className="muted">Width {(selOpening.to - selOpening.from).toFixed(2)} m</p>
            <button className="danger" onClick={del}>
              Delete
            </button>
          </section>
        )}

        <section className="ed-card">
          <h4>
            Rooms · {totalArea.toFixed(1)} м²
          </h4>
          {doc.roomsList.length === 0 && <p className="muted">No rooms yet.</p>}
          <ul className="ed-list">
            {doc.roomsList.map((r) => (
              <li key={r.id}>
                <button className={sel?.id === r.id ? 'on' : ''} onClick={() => setSel({ type: 'room', id: r.id })}>
                  <i style={{ background: KIND_FILL[r.kind] }} />
                  {r.name}
                  <span>{(r.w * r.d).toFixed(1)} м²</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="muted">
            {doc.openings.filter((o) => o.kind === 'door').length} doors · {doc.openings.filter((o) => o.kind === 'window').length} windows
          </p>
        </section>

        {warns.length > 0 && (
          <section className="ed-card">
            <h4>Check</h4>
            <ul className="ed-warn">
              {warns.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="ed-card">
          <h4>3D preview · windows at the blue line</h4>
          <div className="ed-preview">
            <Preview unit={unit} />
          </div>
          {unit && (
            <p className="muted">
              {unit.width.toFixed(2)} × {unit.depth.toFixed(2)} m footprint
            </p>
          )}
        </section>

        <section className="ed-card">
          <h4>Export</h4>
          <div className="ed-buttons">
            <button disabled={!unit} onClick={download}>
              Download unit JSON
            </button>
            <button disabled={!unit} onClick={copyTs}>
              Copy as TypeScript
            </button>
            <button onClick={saveProject}>Save tracing</button>
            <label className="ed-file">
              <input type="file" accept="application/json" onChange={(e) => e.target.files?.[0] && openProject(e.target.files[0])} />
              Open tracing
            </label>
            <button
              className="danger"
              onClick={() => {
                if (!doc.roomsList.length && !doc.openings.length) return
                commit({ ...doc, roomsList: [], openings: [] })
                setSel(null)
              }}
            >
              Clear drawing
            </button>
          </div>
        </section>
        <p className="muted small">Grid snap {round(GRID * 100, 1)} cm · edges snap to other rooms · Delete removes · Ctrl+Z undo · scroll to zoom</p>
      </aside>
    </div>
  )
}
