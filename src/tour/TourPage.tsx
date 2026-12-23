import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CanvasTexture,
  CircleGeometry,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three'
import { findTour, type Tour } from '../content/tours'
import { useT } from '../i18n'
import { useStore } from '../store'
import './tour.css'

const R = 500
/** direction of a panorama pixel (u, v in 0..1) — matches a SphereGeometry mirrored on x */
function dirOf(u: number, v: number) {
  const lon = 2 * Math.PI * u
  const lat = Math.PI * v
  return new Vector3(Math.cos(lon) * Math.sin(lat), Math.cos(lat), Math.sin(lon) * Math.sin(lat))
}

/** the floor disc that hides the camera stand / blurred table straight below */
function logoDisc() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#f3f1ec'
  g.beginPath()
  g.arc(256, 256, 256, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(201,162,107,0.7)'
  g.lineWidth = 6
  g.beginPath()
  g.arc(256, 256, 230, 0, Math.PI * 2)
  g.stroke()
  g.font = '800 64px "Fira Sans Extra Condensed", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const a = 'Bayasakh'
  const b = '3D'
  const wa = g.measureText(a).width
  const wb = g.measureText(b).width
  const x0 = 256 - (wa + wb) / 2
  g.textAlign = 'left'
  g.fillStyle = '#0f1b2d'
  g.fillText(a, x0, 256)
  g.fillStyle = '#c9a26b'
  g.fillText(b, x0 + wa, 256)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

export function TourPage({ tourId, sceneId, back }: { tourId: string; sceneId?: string; back: string }) {
  const tour = findTour(tourId)
  if (!tour) return <TourMissing back={back} />
  return <TourViewer tour={tour} sceneId={sceneId} back={back} />
}

/** An old link to a tour that has been taken down. */
function TourMissing({ back }: { back: string }) {
  const mn = useStore((s) => s.lang) === 'mn'
  return (
    <div className="tour-missing">
      <p>{mn ? 'Энэ аялал сайтад байхгүй болсон.' : 'This tour is no longer on the site.'}</p>
      <a className="btn primary" href={back}>{mn ? 'Төсөл рүү буцах' : 'Back to the project'}</a>
    </div>
  )
}

function TourViewer({ tour, sceneId, back }: { tour: Tour; sceneId?: string; back: string }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const host = useRef<HTMLDivElement>(null)
  const hotLayer = useRef<HTMLDivElement>(null)
  const [cur, setCur] = useState(() => tour.scenes.find((s) => s.id === sceneId)?.id ?? tour.scenes[0].id)
  const [fade, setFade] = useState(true)
  const [showPlan, setShowPlan] = useState(() => window.innerWidth > 800)
  const [bigPlan, setBigPlan] = useState(false)
  const scene = tour.scenes.find((s) => s.id === cur)!
  const api = useRef<{ show: (id: string) => void; zoom: (d: number) => void } | null>(null)
  const projectSlug = tour.project

  // keep the address in step so a room of the tour can be shared
  useEffect(() => {
    const h = `#/p/${projectSlug}/tour/${tour.id}/${cur}`
    if (window.location.hash !== h) history.replaceState(null, '', h)
  }, [cur, projectSlug, tour.id])

  // hotspot labels follow the language
  useEffect(() => {
    hotLayer.current?.querySelectorAll<HTMLElement>('.tour-hot').forEach((b) => {
      const target = tour.scenes.find((x) => x.id === b.dataset.to)
      const l = b.querySelector('.tour-hot-label')
      if (target && l) l.textContent = target.name[lang]
    })
  }, [lang, tour])

  useEffect(() => {
    const el = host.current!
    const renderer = new WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = SRGBColorSpace
    el.appendChild(renderer.domElement)
    const cam = new PerspectiveCamera(75, 1, 1, 1100)
    const sc = new Scene()
    const geo = new SphereGeometry(R, 64, 40)
    geo.scale(-1, 1, 1)
    const mat = new MeshBasicMaterial()
    const sphere = new Mesh(geo, mat)
    sc.add(sphere)
    const discMat = new MeshBasicMaterial({ map: logoDisc() })
    const disc = new Mesh(new CircleGeometry(1, 64), discMat)
    disc.rotation.x = -Math.PI / 2
    sc.add(disc)

    const loader = new TextureLoader()
    const cache = new Map<string, Promise<Texture>>()
    const load = (src: string) => {
      if (!cache.has(src))
        cache.set(
          src,
          loader.loadAsync(src).then((tx) => {
            tx.colorSpace = SRGBColorSpace
            tx.minFilter = LinearFilter
            tx.generateMipmaps = false
            tx.anisotropy = renderer.capabilities.getMaxAnisotropy()
            return tx
          }),
        )
      return cache.get(src)!
    }

    let u = 0.5
    let v = 0.52
    let fov = 75
    let dirty = true
    let hotspots: { p: Vector3; el: HTMLElement }[] = []
    const draw = () => {
      dirty = false
      const w = el.clientWidth
      const h = el.clientHeight
      renderer.setSize(w, h, false)
      cam.aspect = w / h
      cam.fov = fov
      cam.updateProjectionMatrix()
      cam.lookAt(dirOf(u, v).multiplyScalar(10))
      renderer.render(sc, cam)
      for (const hs of hotspots) {
        const q = hs.p.clone().project(cam)
        const visible = q.z < 1 && Math.abs(q.x) < 1.1 && Math.abs(q.y) < 1.1
        hs.el.style.display = visible ? '' : 'none'
        if (visible) hs.el.style.transform = `translate(${((q.x + 1) / 2) * w}px, ${((1 - q.y) / 2) * h}px) translate(-50%, -50%)`
      }
    }
    let raf = 0
    const loop = () => {
      if (dirty) draw()
      raf = requestAnimationFrame(loop)
    }
    loop()
    const ro = new ResizeObserver(() => (dirty = true))
    ro.observe(el)

    let token = 0
    const show = async (id: string) => {
      const s = tour.scenes.find((x) => x.id === id)
      if (!s) return
      const my = ++token
      setFade(true)
      let tx: Texture
      try {
        tx = await load(s.image)
      } catch {
        setFade(false)
        return
      }
      if (my !== token) return
      mat.map = tx
      mat.needsUpdate = true
      const a = ((s.nadir ?? 0) * Math.PI) / 180
      disc.visible = a > 0
      const y = -R * 0.97
      disc.position.set(0, y, 0)
      disc.scale.setScalar(Math.abs(y) * Math.tan(a))
      u = s.startU ?? 0.5
      v = 0.52
      fov = 75
      const layer = hotLayer.current!
      layer.innerHTML = ''
      hotspots = s.hotspots.map((hp) => {
        const target = tour.scenes.find((x) => x.id === hp.to)
        const b = document.createElement('button')
        b.className = 'tour-hot'
        b.dataset.to = hp.to
        b.innerHTML = '<span class="tour-hot-dot">↑</span><span class="tour-hot-label"></span>'
        ;(b.querySelector('.tour-hot-label') as HTMLElement).textContent = target ? target.name[useStore.getState().lang] : hp.to
        b.onclick = (e) => {
          e.stopPropagation()
          setCur(hp.to)
        }
        layer.appendChild(b)
        return { p: dirOf(hp.u, hp.v).multiplyScalar(R * 0.9), el: b }
      })
      dirty = true
      setFade(false)
      // warm up the rooms you can walk to next
      s.hotspots.forEach((hp) => {
        const n = tour.scenes.find((x) => x.id === hp.to)
        if (n) void load(n.image).catch(() => {})
      })
    }

    // drag to look, wheel / pinch to zoom
    let drag: { x: number; y: number; u: number; v: number } | null = null
    const pts = new Map<number, { x: number; y: number }>()
    let pinch0 = 0
    let fov0 = fov
    const clampFov = (f: number) => Math.min(95, Math.max(35, f))
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y)
        fov0 = fov
        drag = null
      } else drag = { x: e.clientX, y: e.clientY, u, v }
    }
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]
        fov = clampFov((fov0 * pinch0) / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)))
        dirty = true
        return
      }
      if (!drag) return
      // one screen height of drag turns the view by about one field of view
      const k = fov / 360 / el.clientHeight
      u = drag.u - (e.clientX - drag.x) * k
      v = Math.min(0.9, Math.max(0.1, drag.v - (e.clientY - drag.y) * k * 2))
      dirty = true
    }
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId)
      drag = null
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      fov = clampFov(fov + e.deltaY * 0.04)
      dirty = true
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') u -= 0.02
      else if (e.key === 'ArrowRight') u += 0.02
      else if (e.key === 'ArrowUp') v = Math.max(0.1, v - 0.02)
      else if (e.key === 'ArrowDown') v = Math.min(0.9, v + 0.02)
      else return
      dirty = true
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    api.current = {
      show: (id) => void show(id),
      zoom: (d) => {
        fov = clampFov(fov + d)
        dirty = true
      },
    }
    void show(cur)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      cache.forEach((p) => p.then((x) => x.dispose()).catch(() => {}))
      geo.dispose()
      mat.dispose()
      discMat.map?.dispose()
      discMat.dispose()
      renderer.dispose()
      el.removeChild(renderer.domElement)
      api.current = null
    }
    // built once per tour; room changes go through api.show
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    api.current?.show(cur)
  }, [cur])

  const idx = useMemo(() => tour.scenes.findIndex((s) => s.id === cur), [tour, cur])
  const chips = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const b = chips.current?.children[idx] as HTMLElement | undefined
    b?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [idx])
  return (
    <div className="tour">
      <div className="tour-stage" ref={host} />
      <div className="tour-hots" ref={hotLayer} />
      <div className={`tour-fade${fade ? ' on' : ''}`} />

      <header className="tour-top">
        <a className="round-btn glass-btn" href={back} aria-label={t('back')}>
          ←
        </a>
        <div className="tour-title glass">
          <small>{tour.name[lang]}</small>
          <b>{scene.name[lang]}</b>
        </div>
        <span className="tour-badge">360°</span>
      </header>

      {tour.plan && (
        <div className={`tour-plan glass${showPlan ? (bigPlan ? ' big' : '') : ' closed'}`}>
          <div className="tour-plan-bar">
            <button onClick={() => setShowPlan((x) => !x)} aria-expanded={showPlan}>
              {t('tourPlan')} <span aria-hidden="true">{showPlan ? '×' : '▦'}</span>
            </button>
            {showPlan && (
              <button onClick={() => setBigPlan((x) => !x)} aria-pressed={bigPlan}>
                {t(bigPlan ? 'planSmaller' : 'planBigger')}
              </button>
            )}
          </div>
          {showPlan && (
            <div className="tour-plan-img">
              <img src={tour.plan} alt="" />
              {tour.scenes.map((s) =>
                s.plan ? (
                  <button
                    key={s.id}
                    className={`tour-pin${s.id === cur ? ' on' : ''}`}
                    style={{ left: `${s.plan.x * 100}%`, top: `${s.plan.y * 100}%` }}
                    onClick={() => setCur(s.id)}
                    title={s.name[lang]}
                    aria-label={s.name[lang]}
                  />
                ) : null,
              )}
            </div>
          )}
        </div>
      )}

      <div className="tour-zoom">
        <button className="round-btn glass-btn" onClick={() => api.current?.zoom(-10)} aria-label="+">
          +
        </button>
        <button className="round-btn glass-btn" onClick={() => api.current?.zoom(10)} aria-label="−">
          −
        </button>
      </div>

      <footer className="tour-bottom">
        <div className="tour-rooms glass" ref={chips}>
          {tour.scenes.map((s, i) => (
            <button key={s.id} className={i === idx ? 'on' : ''} onClick={() => setCur(s.id)}>
              {s.name[lang]}
            </button>
          ))}
        </div>
        <p className="tour-hint">
          {t('tourHint')}
          {tour.note ? ` · ${tour.note[lang]}` : ''}
        </p>
      </footer>
    </div>
  )
}
