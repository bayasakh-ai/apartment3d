import { VIEWER } from '../route'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { STORAGE_ACTIVE, STORAGE_BUILDING } from '../data/building'
import { FACADE_COLORS, FACADE_STYLES } from '../plan/facadeOptions'
import type { RoomKind } from '../plan/types'
import '../editor/editor.css'
import { analyzePlan, findRooms, type Analysis, type Barrier, type DetectedRoom } from './detect'
import { EMPTY_SESSION, KIND_NAME, UNIT_COLORS, anchorOf, loadSession, resolveRooms, roomAt, saveSession, toSpec, type ImportSession, type RoomEdit } from './session'
import './import.css'

type Tool = 'assign' | 'select' | 'gap' | 'measure' | 'pan'
type Pt = { x: number; y: number }

const TOOLS: { id: Tool; label: string; key: string; hint: string }[] = [
  { id: 'assign', label: 'Assign', key: 'A', hint: 'Click rooms to add them to (or remove them from) the active apartment.' },
  { id: 'select', label: 'Select', key: 'V', hint: 'Click a room to rename it, change its type, or mark it as not a room.' },
  { id: 'gap', label: 'Close gap', key: 'G', hint: 'Drag a line across an opening (e.g. an apartment entrance) to split the space there.' },
  { id: 'measure', label: 'Measure', key: 'M', hint: 'Click both ends of a dimension you know, then type its real length to set the scale.' },
  { id: 'pan', label: 'Pan', key: 'H', hint: 'Drag to move. Scroll to zoom.' },
]
const KINDS: RoomKind[] = ['living', 'bedroom', 'kitchen', 'bath', 'hall', 'corridor', 'other']
const MAX_SIDE = 3000

function imageDataOf(url: string): Promise<{ data: ImageData; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const im = new Image()
    im.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(im.naturalWidth, im.naturalHeight))
      const w = Math.round(im.naturalWidth * k)
      const h = Math.round(im.naturalHeight * k)
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(im, 0, 0, w, h)
      resolve({ data: ctx.getImageData(0, 0, w, h), w, h })
    }
    im.onerror = reject
    im.src = url
  })
}

export function ImportPage() {
  const [s, setS] = useState<ImportSession>(loadSession)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [rooms, setRooms] = useState<DetectedRoom[]>([])
  const [busy, setBusy] = useState('')
  const [tool, setTool] = useState<Tool>('assign')
  const [activeUnit, setActiveUnit] = useState<string | null>(s.units[0]?.slot ?? null)
  const [selected, setSelected] = useState<Pt | null>(null) // a point inside the selected room
  const [view, setView] = useState({ tx: 20, ty: 20, zoom: 0.4 }) // zoom = screen px per image px
  const [draft, setDraft] = useState<{ a: Pt; b: Pt } | null>(null)
  const [measure, setMeasure] = useState<Pt[]>([])
  const [measureLen, setMeasureLen] = useState('')
  const [showDetection, setShowDetection] = useState(true)
  const [toast, setToast] = useState('')
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ mode: 'pan' | 'gap'; screen: Pt; view: typeof view; a?: Pt } | null>(null)

  const flash = (m: string) => {
    setToast(m)
    window.setTimeout(() => setToast(''), 2600)
  }

  // persist session
  useEffect(() => {
    if (!saveSession(s) && s.image) console.warn('Plan image too large for browser storage; it will need re-uploading next time.')
  }, [s])

  // ---------- analysis ----------
  const fit = useCallback((w: number, h: number) => {
    const r = svgRef.current?.getBoundingClientRect()
    if (!r) return
    const zoom = Math.min((r.width - 40) / w, (r.height - 40) / h)
    setView({ zoom, tx: (r.width - w * zoom) / 2, ty: (r.height - h * zoom) / 2 })
  }, [])

  const runAnalysis = useCallback(
    async (url: string, sess: ImportSession) => {
      setBusy('Detecting walls, windows and doors…')
      await new Promise((r) => setTimeout(r, 30))
      const { data, w, h } = await imageDataOf(url)
      const a = analyzePlan({ width: w, height: h, data: data.data })
      setAnalysis(a)
      setRooms(findRooms(a, sess.barriers))
      setBusy('')
      fit(w, h)
      return a
    },
    [fit],
  )

  useEffect(() => {
    if (s.image && !analysis) void runAnalysis(s.image.url, s)
    // only on first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onFile = (file: File) => {
    if (file.type === 'application/pdf') {
      flash('PDF is not supported yet: export the page as PNG first.')
      return
    }
    const reader = new FileReader()
    reader.onload = async () => {
      const url = String(reader.result)
      const { w, h } = await imageDataOf(url)
      const fresh: ImportSession = { ...EMPTY_SESSION, building: s.building, image: { url, w, h } }
      const a = await runAnalysis(url, fresh)
      fresh.ppm = a.ppmFromDoors
      fresh.ppmSource = a.ppmFromDoors ? 'doors' : null
      fresh.units = [{ slot: '01', name: 'Apartment 1' }]
      setS(fresh)
      setActiveUnit('01')
      setSelected(null)
      flash(`Found ${a.walls.length} wall pieces, ${a.windows.length} windows, ${a.doors.length} doors.${a.mode === 'auto' ? ' Measure one dimension to set the exact scale.' : ''}`)
    }
    reader.readAsDataURL(file)
  }

  // re-split rooms when barriers change
  const setBarriers = (barriers: Barrier[]) => {
    setS((cur) => ({ ...cur, barriers }))
    if (analysis) setRooms(findRooms(analysis, barriers))
  }

  const resolved = useMemo(() => resolveRooms(rooms, s), [rooms, s])
  const unitColor = (slot: string | null) => (slot ? UNIT_COLORS[Math.max(0, s.units.findIndex((u) => u.slot === slot)) % UNIT_COLORS.length] : '#8a8f98')
  const selRoom = selected ? roomAt(rooms, selected.x, selected.y) : null
  const selResolved = selRoom ? resolved.find((r) => r.det === selRoom) : undefined
  const selExcluded = !!selRoom && !selResolved

  const addEdit = (room: DetectedRoom, patch: Omit<RoomEdit, 'x' | 'y'>) => {
    const p = anchorOf(room)
    setS((cur) => ({ ...cur, edits: [...cur.edits, { ...p, ...patch }] }))
  }

  // ---------- pointer ----------
  const toImg = (e: { clientX: number; clientY: number }): Pt => {
    const r = svgRef.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left - view.tx) / view.zoom, y: (e.clientY - r.top - view.ty) / view.zoom }
  }
  const onDown = (e: React.PointerEvent) => {
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    const p = toImg(e)
    const screen = { x: e.clientX, y: e.clientY }
    if (e.button === 1 || e.button === 2 || tool === 'pan') {
      drag.current = { mode: 'pan', screen, view }
      return
    }
    if (tool === 'gap') {
      drag.current = { mode: 'gap', screen, view, a: p }
      setDraft({ a: p, b: p })
      return
    }
    if (tool === 'measure') {
      setMeasure((m) => (m.length >= 2 ? [p] : [...m, p]))
      return
    }
    const room = roomAt(rooms, p.x, p.y)
    if (!room) {
      drag.current = { mode: 'pan', screen, view }
      return
    }
    if (tool === 'select') {
      setSelected(anchorOf(room))
      return
    }
    // assign
    if (!activeUnit) {
      flash('Add an apartment first.')
      return
    }
    const r = resolved.find((q) => q.det === room)
    if (!r) addEdit(room, { excluded: false, unit: activeUnit })
    else addEdit(room, { unit: r.unit === activeUnit ? null : activeUnit })
    setSelected(anchorOf(room))
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (d.mode === 'pan') setView({ ...d.view, tx: d.view.tx + e.clientX - d.screen.x, ty: d.view.ty + e.clientY - d.screen.y })
    else if (d.mode === 'gap' && d.a) {
      let b = toImg(e)
      // keep gap lines straight: snap to horizontal / vertical
      if (Math.abs(b.x - d.a.x) > Math.abs(b.y - d.a.y)) b = { x: b.x, y: d.a.y }
      else b = { x: d.a.x, y: b.y }
      setDraft({ a: d.a, b })
    }
  }
  const onUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.mode === 'gap' && draft) {
      const len = Math.hypot(draft.b.x - draft.a.x, draft.b.y - draft.a.y)
      if (len > 5) {
        const t = analysis?.wallThickness ?? 10
        // extend a little so the line reliably meets the walls
        const ux = (draft.b.x - draft.a.x) / len
        const uy = (draft.b.y - draft.a.y) / len
        const b: Barrier = { x0: draft.a.x - ux * t, y0: draft.a.y - uy * t, x1: draft.b.x + ux * t, y1: draft.b.y + uy * t }
        setBarriers([...s.barriers, b])
      }
      setDraft(null)
    }
  }
  const onWheel = (e: React.WheelEvent) => {
    const r = svgRef.current!.getBoundingClientRect()
    const sx = e.clientX - r.left
    const sy = e.clientY - r.top
    const k = Math.exp(-e.deltaY * 0.0015)
    setView((v) => {
      const zoom = Math.min(Math.max(v.zoom * k, 0.05), 8)
      const kk = zoom / v.zoom
      return { zoom, tx: sx - (sx - v.tx) * kk, ty: sy - (sy - v.ty) * kk }
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      const t = TOOLS.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
      if (t && !e.ctrlKey && !e.metaKey) setTool(t.id)
      if (e.key === 'Escape') {
        setMeasure([])
        setSelected(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---------- actions ----------
  const applyMeasure = () => {
    const L = parseFloat(measureLen.replace(',', '.'))
    if (measure.length !== 2 || !(L > 0)) return
    const d = Math.hypot(measure[1].x - measure[0].x, measure[1].y - measure[0].y)
    setS((cur) => ({ ...cur, ppm: d / L, ppmSource: 'measured' }))
    setMeasure([])
    setMeasureLen('')
    setTool('assign')
    flash('Scale set from your measurement.')
  }
  const addUnit = () => {
    const n = s.units.length + 1
    const slot = String(n).padStart(2, '0')
    setS((cur) => ({ ...cur, units: [...cur.units, { slot, name: `Apartment ${n}` }] }))
    setActiveUnit(slot)
    setTool('assign')
  }
  const removeUnit = (slot: string) => {
    setS((cur) => ({ ...cur, units: cur.units.filter((u) => u.slot !== slot) }))
    if (activeUnit === slot) setActiveUnit(null)
  }
  const openInViewer = () => {
    if (!analysis) return
    const spec = toSpec(analysis, rooms, s)
    if (!spec.plan.units.length) {
      flash('Assign rooms to at least one apartment first.')
      return
    }
    try {
      localStorage.setItem(STORAGE_BUILDING, JSON.stringify(spec))
      localStorage.setItem(STORAGE_ACTIVE, 'imported')
    } catch {
      flash('Could not save to browser storage.')
      return
    }
    window.location.hash = VIEWER
    window.location.reload()
  }
  const downloadSpec = () => {
    if (!analysis) return
    const blob = new Blob([JSON.stringify(toSpec(analysis, rooms, s), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${s.building.name.replace(/\W+/g, '-').toLowerCase() || 'building'}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  // ---------- render ----------
  const ppm = s.ppm ?? analysis?.ppmFromDoors ?? null
  const sw = 1 / view.zoom
  const hint = TOOLS.find((t) => t.id === tool)!.hint
  const unitStats = s.units.map((u) => {
    const rs = resolved.filter((r) => r.unit === u.slot)
    return { ...u, rooms: rs.length, area: rs.reduce((a, r) => a + r.areaM2, 0), count: rs.filter((r) => r.kind === 'living' || r.kind === 'bedroom').length }
  })

  return (
    <div className="editor">
      <header className="ed-top">
        <a href={VIEWER} className="ed-back">
          ← Viewer
        </a>
        <b>Import floor plan</b>
        <div className="ed-tools">
          {TOOLS.map((t) => (
            <button key={t.id} className={tool === t.id ? 'on' : ''} onClick={() => setTool(t.id)} title={`${t.label} (${t.key})`}>
              {t.label}
              <kbd>{t.key}</kbd>
            </button>
          ))}
        </div>
        <label className="ed-inline small-toggle">
          <input type="checkbox" checked={showDetection} onChange={(e) => setShowDetection(e.target.checked)} /> Show detection
        </label>
        {analysis && <button onClick={() => fit(analysis.width, analysis.height)}>Fit</button>}
      </header>

      <main className="ed-canvas">
        <svg ref={svgRef} className={`tool-${tool === 'assign' || tool === 'select' ? 'select' : tool === 'pan' ? 'pan' : 'room'}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onWheel={onWheel} onContextMenu={(e) => e.preventDefault()}>
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.zoom})`}>
            {s.image && <image href={s.image.url} x={0} y={0} width={analysis?.width ?? s.image.w} height={analysis?.height ?? s.image.h} preserveAspectRatio="none" />}

            {/* rooms */}
            {rooms.map((room) => {
              const r = resolved.find((q) => q.det === room)
              const on = selRoom === room
              const fill = r ? unitColor(r.unit) : '#ff4d4d'
              return (
                <g key={room.id} opacity={r ? 1 : 0.6}>
                  {room.rects.map((q, i) => (
                    <rect key={i} x={q.x0} y={q.y0} width={q.x1 - q.x0} height={q.y1 - q.y0} fill={fill} fillOpacity={r ? (r.unit ? 0.42 : 0.18) : 0.12} />
                  ))}
                  {on &&
                    room.rects.map((q, i) => (
                      <rect key={`o${i}`} x={q.x0} y={q.y0} width={q.x1 - q.x0} height={q.y1 - q.y0} fill="none" stroke="#fff" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                    ))}
                </g>
              )
            })}

            {showDetection && analysis && (
              <g pointerEvents="none">
                {analysis.walls.map((w, i) => (
                  <rect key={i} x={w.x0} y={w.y0} width={w.x1 - w.x0} height={w.y1 - w.y0} fill="none" stroke="#ff3b3b" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                ))}
                {analysis.windows.map((w, i) => (
                  <rect key={i} x={w.x0} y={w.y0} width={w.x1 - w.x0} height={w.y1 - w.y0} fill="#1e90ff" fillOpacity={0.7} />
                ))}
                {analysis.doors.map((d, i) => (
                  <rect key={i} x={d.x0} y={d.y0} width={d.x1 - d.x0} height={d.y1 - d.y0} fill="none" stroke="#ff9f1a" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                ))}
              </g>
            )}

            {/* labels */}
            {resolved.map((r) => (
              <g key={r.det.id} pointerEvents="none">
                <text x={anchorOf(r.det).x} y={anchorOf(r.det).y} fontSize={13 * sw} textAnchor="middle" className="imp-label" strokeWidth={3.5 * sw}>
                  {r.name}
                </text>
                <text x={anchorOf(r.det).x} y={anchorOf(r.det).y + 15 * sw} fontSize={11 * sw} textAnchor="middle" className="imp-label sub" strokeWidth={3 * sw}>
                  {r.areaM2.toFixed(1)} м²{r.unit ? ` · ${s.units.find((u) => u.slot === r.unit)?.name ?? ''}` : ''}
                </text>
              </g>
            ))}

            {s.barriers.map((b, i) => (
              <line key={i} x1={b.x0} y1={b.y0} x2={b.x1} y2={b.y1} stroke="#ff3df2" strokeWidth={4} vectorEffect="non-scaling-stroke" strokeDasharray="8 5" />
            ))}
            {draft && <line x1={draft.a.x} y1={draft.a.y} x2={draft.b.x} y2={draft.b.y} stroke="#ff3df2" strokeWidth={3} vectorEffect="non-scaling-stroke" />}
            {measure.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={5 * sw} fill="#ff4d6d" />
            ))}
            {measure.length === 2 && <line x1={measure[0].x} y1={measure[0].y} x2={measure[1].x} y2={measure[1].y} stroke="#ff4d6d" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
          </g>
        </svg>
        <div className="ed-hint">{hint}</div>
        {!s.image && !busy && (
          <label className="ed-drop">
            <input type="file" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            <b>Upload a floor plan image</b>
            <span>Any clean floor plan image (PNG or JPG). Walls are found by their thickness, in any colour.</span>
          </label>
        )}
        {busy && <div className="ed-busy">{busy}</div>}
        {toast && <div className="ed-toast">{toast}</div>}
      </main>

      <aside className="ed-side">
        {tool === 'measure' && (
          <section className="ed-card accent">
            <h4>Measure</h4>
            {measure.length < 2 ? (
              <p>Click both ends of a dimension you know ({measure.length}/2).</p>
            ) : (
              <form className="ed-row" onSubmit={(e) => { e.preventDefault(); applyMeasure() }}>
                <input autoFocus placeholder="Real length, m" value={measureLen} onChange={(e) => setMeasureLen(e.target.value)} inputMode="decimal" />
                <button type="submit">Apply</button>
              </form>
            )}
          </section>
        )}

        <section className="ed-card">
          <h4>1 · Plan</h4>
          <label className="ed-file">
            <input type="file" accept="image/*,application/pdf" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            {s.image ? 'Upload another plan' : 'Upload plan image'}
          </label>
          {analysis && (
            <p className="muted">
              {analysis.walls.length} wall pieces · {analysis.windows.length} windows · {analysis.doors.length} doors · {rooms.length} spaces
            </p>
          )}
        </section>

        {analysis && (
          <section className="ed-card">
            <h4>2 · Scale</h4>
            {ppm ? (
              <>
                <p className={s.ppmSource === 'measured' ? 'ok' : 'warn'}>
                  1 m = {ppm.toFixed(1)} px · {s.ppmSource === 'measured' ? 'measured' : 'rough guess from door sizes: measure one dimension for real sizes'}
                </p>
                <p className="muted">
                  Plan is about {(analysis.width / ppm).toFixed(1)} × {(analysis.height / ppm).toFixed(1)} m
                </p>
              </>
            ) : (
              <p className="warn">No scale yet.</p>
            )}
            {s.ppmSource !== 'measured' && (
              <button className="ed-small" onClick={() => setTool('measure')}>
                Measure a known length
              </button>
            )}
          </section>
        )}

        {analysis && (
          <section className="ed-card">
            <h4>3 · Apartments</h4>
            <ul className="ed-list units">
              {unitStats.map((u, i) => (
                <li key={u.slot}>
                  <button className={activeUnit === u.slot ? 'on' : ''} onClick={() => { setActiveUnit(u.slot); setTool('assign') }}>
                    <i style={{ background: UNIT_COLORS[i % UNIT_COLORS.length] }} />
                    <input
                      value={u.name}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setS((cur) => ({ ...cur, units: cur.units.map((q) => (q.slot === u.slot ? { ...q, name: e.target.value } : q)) }))}
                    />
                    <span>{u.rooms ? `${u.count} өрөө · ${u.area.toFixed(1)} м²` : 'no rooms'}</span>
                  </button>
                  <button className="x" title="Remove apartment" onClick={() => removeUnit(u.slot)}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <button className="ed-small" onClick={addUnit}>
              + Add apartment
            </button>
            <p className="muted">Gray = common area (corridor, stairs). Red = not a room. Use Close gap where an apartment opens straight onto the corridor.</p>
            {s.barriers.length > 0 && (
              <button className="ed-small" onClick={() => setBarriers(s.barriers.slice(0, -1))}>
                Undo last gap line ({s.barriers.length})
              </button>
            )}
          </section>
        )}

        {selRoom && (
          <section className="ed-card">
            <h4>Room</h4>
            {selResolved ? (
              <div className="ed-grid">
                <label className="span2">
                  Name
                  <input value={selResolved.name} onChange={(e) => addEdit(selRoom, { name: e.target.value })} />
                </label>
                <label>
                  Type
                  <select value={selResolved.kind} onChange={(e) => addEdit(selRoom, { kind: e.target.value as RoomKind, name: KIND_NAME[e.target.value as RoomKind] })}>
                    {KINDS.map((k) => (
                      <option key={k} value={k}>
                        {KIND_NAME[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Apartment
                  <select value={selResolved.unit ?? ''} onChange={(e) => addEdit(selRoom, { unit: e.target.value || null })}>
                    <option value="">Common area</option>
                    {s.units.map((u) => (
                      <option key={u.slot} value={u.slot}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="muted span2">{selResolved.areaM2.toFixed(1)} м²</p>
                <button className="danger span2" onClick={() => addEdit(selRoom, { excluded: true })}>
                  Not a room (outside / void)
                </button>
              </div>
            ) : (
              selExcluded && (
                <button className="ed-small" onClick={() => addEdit(selRoom, { excluded: false })}>
                  Restore as room
                </button>
              )
            )}
          </section>
        )}

        {analysis && (
          <section className="ed-card">
            <h4>4 · Building</h4>
            <div className="ed-grid">
              <label className="span2">
                Name
                <input value={s.building.name} onChange={(e) => setS({ ...s, building: { ...s.building, name: e.target.value } })} />
              </label>
              <label>
                Floors
                <input type="number" min={1} max={60} value={s.building.floors} onChange={(e) => { const f = Math.max(1, +e.target.value); setS({ ...s, building: { ...s.building, floors: f, groundIsLobby: f > 1 && s.building.groundIsLobby } }) }} />
              </label>
              <label>
                Price ₮/м²
                <input type="number" step={100000} value={s.building.basePricePerM2} onChange={(e) => setS({ ...s, building: { ...s.building, basePricePerM2: +e.target.value } })} />
              </label>
              <label className="span2">
                North on the drawing (for real sunlight)
                <select value={s.building.northAngle ?? 0} onChange={(e) => setS({ ...s, building: { ...s.building, northAngle: +e.target.value } })}>
                  <option value={0}>Up</option>
                  <option value={90}>Right</option>
                  <option value={180}>Down</option>
                  <option value={270}>Left</option>
                </select>
              </label>
              <label>
                Facade
                <select
                  value={s.building.facade?.style ?? 'metal'}
                  onChange={(e) => {
                    const st = e.target.value as (typeof FACADE_STYLES)[number]
                    setS({ ...s, building: { ...s.building, facade: { ...s.building.facade, style: st, color: FACADE_COLORS[st][0] } } })
                  }}
                >
                  {FACADE_STYLES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Colour
                <select
                  value={s.building.facade?.color ?? '#c9b48a'}
                  onChange={(e) => setS({ ...s, building: { ...s.building, facade: { ...s.building.facade, style: s.building.facade?.style ?? 'metal', color: e.target.value } } })}
                >
                  {FACADE_COLORS[s.building.facade?.style ?? 'metal'].map((c) => (
                    <option key={c} value={c} style={{ background: c }}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="span2 ed-check">
                <input type="checkbox" disabled={s.building.floors <= 1} checked={s.building.groundIsLobby && s.building.floors > 1} onChange={(e) => setS({ ...s, building: { ...s.building, groundIsLobby: e.target.checked } })} />
                Ground floor is lobby (no apartments)
              </label>
            </div>
            <div className="ed-buttons">
              <button className="primary-btn" onClick={openInViewer}>
                Open in 3D viewer
              </button>
              <button onClick={downloadSpec}>Download building JSON</button>
            </div>
          </section>
        )}
      </aside>
    </div>
  )
}
