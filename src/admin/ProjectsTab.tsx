import { useEffect, useMemo, useState } from 'react'
import { setAdminProject } from '../boot'
import { BUILT_IN_SLUGS, DEFAULT_PROJECT, LOAN_PRESETS, PROJECTS, type L, type LoanPreset, type Project } from '../content/site'
import { asComplex } from '../data/building'
import { pack, unpack } from '../data/pack'
import { REAL_COMPLEX } from '../data/real'
import type { BuildingSpec, ComplexSpec } from '../plan/types'
import { ApiError, deleteProject, getProject, getProjects, putProject, type ProjectRow } from './api'

type Lang = 'mn' | 'en'
const T = {
  mn: {
    projects: 'Төслүүд', add: '+ Шинэ төсөл', builtIn: 'Үндсэн (кодод)', published: 'Нийтэлсэн', draft: 'Ноорог', edit: 'Засах', manage: 'Удирдах',
    managing: 'Одоо удирдаж буй', view: 'Үзэх', del: 'Устгах', confirmDel: 'Энэ төслийг бүх үнэ, төлөвтэй нь устгах уу?', save: 'Хадгалах', cancel: 'Болих',
    saving: 'Хадгалж байна…', saved: 'Хадгаллаа', basics: 'Үндсэн мэдээлэл', slug: 'Хаяг (латин, жишээ: sunny-hills)', name: 'Нэр', tagline: 'Товч тайлбар',
    district: 'Байршил', delivery: 'Ашиглалтад орох', status: 'Төлөв', selling: 'Борлуулж байна', coming: 'Удахгүй', lat: 'Өргөрөг', lon: 'Уртраг', sort: 'Дараалал',
    cover: 'Нүүр зураг', coverPick: 'Зураг сонгох', developer: 'Барилгын компани', company: 'Компанийн нэр', about: 'Танилцуулга', founded: 'Байгуулагдсан он',
    delivered: 'Ашиглалтад оруулсан төсөл', built: 'Барьсан айл', phone: 'Утас', phone2: 'Утас 2', email: 'И-мэйл', address: 'Хаяг', hours: 'Цагийн хуваарь',
    mapUrl: 'Газрын зургийн холбоос', highlights: 'Онцлог', icon: 'Тэмдэг', title: 'Гарчиг', text: 'Текст', buying: 'Худалдан авах нөхцөл', faq: 'Түгээмэл асуулт',
    q: 'Асуулт', a: 'Хариулт', loans: 'Зээлийн сонголт (тооцоолуур)', rate: 'Хүү %', minDown: 'Урьдчилгаа доод %', maxYears: 'Дээд хугацаа (жил)',
    maxLoan: 'Дээд хэмжээ ₮', defaults: 'Анхны утга', addRow: '+ Мөр нэмэх', model: '3D загвар', modelHelp: 'Импорт хэрэгслээс татсан байрны JSON (нэг эсвэл хэд хэдэн байр), эсвэл бүтэн хотхоны JSON.',
    upload: 'JSON оруулах', fromBrowser: 'Энэ хөтөч дээр импортолсон байр', copySample: 'Жишээ хотхоныг хуулах', fromImage: 'Зургаас импортлох', fromImageHelp: 'Төлөвлөгөөний зургаа импорт хэрэгсэлд оруулж, айлуудаа тэмдэглээд энд буцаж ирээд «Энэ хөтөч дээр импортолсон байр»-ыг дарна.', noModel: '3D загвар оруулаагүй байна',
    removeModel: 'Загвар хасах', emptyModel: 'Энэ загварт айл алга (өрөө, айлуудыг импорт хэрэгсэлд тэмдэглээгүй). Айлтай загвар оруулна уу.', buildings: 'байр', floors: 'давхар', apartments: 'айл', publish: 'Сайт дээр нийтлэх', needModel: 'Нийтлэхийн өмнө 3D загвар оруулна уу',
    badSlug: 'Хаяг 2–40 тэмдэгт: жижиг латин үсэг, тоо, зураас', slugTaken: 'Энэ хаяг ашиглагдсан', reloadHint: 'Энэ төслийг одоо удирдаж байгаа тул хуудсыг дахин ачаална.',
    open: 'Нээх', badJson: 'JSON уншиж чадсангүй', noServer: 'Сервертэй холбогдсонгүй (local dev?)',
  },
  en: {
    projects: 'Projects', add: '+ New project', builtIn: 'Built in (code)', published: 'Published', draft: 'Draft', edit: 'Edit', manage: 'Manage',
    managing: 'Managing now', view: 'View', del: 'Delete', confirmDel: 'Delete this project with all its prices and statuses?', save: 'Save', cancel: 'Cancel',
    saving: 'Saving…', saved: 'Saved', basics: 'Basics', slug: 'Address (latin, e.g. sunny-hills)', name: 'Name', tagline: 'Tagline',
    district: 'Location', delivery: 'Ready', status: 'Status', selling: 'Selling', coming: 'Coming soon', lat: 'Latitude', lon: 'Longitude', sort: 'Order',
    cover: 'Cover picture', coverPick: 'Choose picture', developer: 'Developer', company: 'Company name', about: 'About', founded: 'Founded',
    delivered: 'Projects delivered', built: 'Apartments built', phone: 'Phone', phone2: 'Phone 2', email: 'Email', address: 'Address', hours: 'Hours',
    mapUrl: 'Map link', highlights: 'Highlights', icon: 'Icon', title: 'Title', text: 'Text', buying: 'How to buy', faq: 'FAQ',
    q: 'Question', a: 'Answer', loans: 'Loan options (calculator)', rate: 'Rate %', minDown: 'Min down %', maxYears: 'Max years',
    maxLoan: 'Max loan ₮', defaults: 'Defaults', addRow: '+ Add row', model: '3D model', modelHelp: 'Building JSON downloaded from the import tool (one or several buildings), or a whole complex JSON.',
    upload: 'Upload JSON', fromBrowser: 'Building imported in this browser', copySample: 'Copy the sample complex', fromImage: 'Import from a plan image', fromImageHelp: 'Open the import tool, upload the plan image, mark the apartments, then come back and press “Building imported in this browser”.', noModel: 'No 3D model yet',
    removeModel: 'Remove model', emptyModel: 'This model has no apartments (rooms and apartments were not marked in the import tool). Add a model with apartments.', buildings: 'buildings', floors: 'floors', apartments: 'apartments', publish: 'Publish on the site', needModel: 'Add a 3D model before publishing',
    badSlug: 'Address: 2–40 characters, lowercase latin letters, digits and dashes', slugTaken: 'This address is taken', reloadHint: 'You are managing this project, so the page reloads.',
    open: 'Open', badJson: 'Could not read the JSON', noServer: 'No server connection (local dev?)',
  },
}
type Tx = (typeof T)['mn']

const blankL = (): L => ({ mn: '', en: '' })
function newProject(): Project {
  const s = PROJECTS[0]
  return {
    slug: '',
    name: blankL(),
    tagline: blankL(),
    district: blankL(),
    delivery: blankL(),
    status: 'selling',
    highlights: [],
    developer: {
      name: '',
      about: blankL(),
      founded: new Date().getFullYear(),
      delivered: 0,
      apartmentsBuilt: 0,
      contact: { phone: '', email: '', address: blankL(), hours: blankL(), mapUrl: '' },
      socials: [],
    },
    // sensible starting texts the developer can edit
    buying: structuredClone(s.buying),
    faq: structuredClone(s.faq),
    loans: structuredClone(LOAN_PRESETS),
  }
}

/** Shrink a picture to ≤1400 px JPEG so it fits in the database. */
async function coverFrom(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, 1400 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * k)
    c.height = Math.round(img.height * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Several single-building JSONs become one complex, side by side. */
function toModel(items: (BuildingSpec | ComplexSpec)[]): ComplexSpec {
  if (items.length === 1) return asComplex(items[0])
  const out: ComplexSpec = { name: '', address: '', northAngle: 0, buildings: [] }
  let x = 0
  for (const it of items) {
    for (const b of asComplex(it).buildings) {
      const xs = [...b.spec.plan.walls, ...b.spec.plan.rooms.flatMap((r) => r.rects)]
      const w = Math.max(...xs.map((r) => r.x1)) - Math.min(...xs.map((r) => r.x0))
      const id = String(out.buildings.length + 1)
      out.buildings.push({ ...b, id, label: id, x: x + b.x, y: b.y })
      x += w + 12
    }
  }
  return out
}

function unitCount(m: ComplexSpec) {
  return m.buildings.reduce((s, b) => s + b.spec.plan.units.length * Math.max(0, b.spec.floors - (b.spec.groundIsLobby && b.spec.floors > 1 ? 1 : 0)), 0)
}

function modelSummary(m: ComplexSpec, tx: Tx) {
  const floors = Math.max(...m.buildings.map((b) => b.spec.floors))
  const units = m.buildings.reduce((s, b) => s + (b.spec.floors - (b.spec.groundIsLobby ? 1 : 0)) * b.spec.plan.units.length, 0)
  return `${m.buildings.length} ${tx.buildings} · ${floors} ${tx.floors} · ~${units} ${tx.apartments}`
}

// ---------- small form pieces ----------
function LField({ label, value, onChange, area }: { label: string; value: L; onChange: (v: L) => void; area?: boolean }) {
  const I = area ? 'textarea' : 'input'
  return (
    <label className="pj-field">
      <span>{label}</span>
      <div className="pj-pair">
        <I placeholder="МН" value={value.mn} onChange={(e) => onChange({ ...value, mn: e.target.value })} />
        <I placeholder="EN" value={value.en} onChange={(e) => onChange({ ...value, en: e.target.value })} />
      </div>
    </label>
  )
}
function Field({ label, value, onChange, type = 'text' }: { label: string; value: string | number; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="pj-field">
      <span>{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
function Rows<Row>({ rows, onChange, make, render, tx }: { rows: Row[]; onChange: (r: Row[]) => void; make: () => Row; render: (r: Row, set: (r: Row) => void) => React.ReactNode; tx: Tx }) {
  return (
    <div className="pj-rows">
      {rows.map((r, i) => (
        <div key={i} className="pj-row">
          <div className="pj-row-body">{render(r, (nr) => onChange(rows.map((x, k) => (k === i ? nr : x))))}</div>
          <button className="adm-ghost" onClick={() => onChange(rows.filter((_, k) => k !== i))} aria-label="remove">
            ✕
          </button>
        </div>
      ))}
      <button onClick={() => onChange([...rows, make()])}>{tx.addRow}</button>
    </div>
  )
}

// ---------- editor ----------
function Editor({ tx, initial, isNew, published: pub0, sort: sort0, onClose, taken }: { tx: Tx; initial: Project; isNew: boolean; published: boolean; sort: number; onClose: (saved: boolean) => void; taken: string[] }) {
  const [p, setP] = useState<Project>(initial)
  const [published, setPublished] = useState(pub0)
  const [sort, setSort] = useState(sort0)
  const [model, setModel] = useState<ComplexSpec | null>(null)
  const [modelState, setModelState] = useState<'loading' | 'stored' | 'none' | 'changed'>(isNew ? 'none' : 'loading')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  // the stored model is loaded to show what it contains
  useEffect(() => {
    if (isNew) return
    getProject(initial.slug)
      .then(async (r) => {
        if (r.model) {
          setModel(await unpack<ComplexSpec>(r.model))
          setModelState('stored')
        } else setModelState('none')
      })
      .catch(() => setModelState('none'))
  }, [isNew, initial.slug])

  const up = <K extends keyof Project>(k: K, v: Project[K]) => setP((x) => ({ ...x, [k]: v }))
  const dev = p.developer
  const upDev = <K extends keyof Project['developer']>(k: K, v: Project['developer'][K]) => setP((x) => ({ ...x, developer: { ...x.developer, [k]: v } }))
  const upContact = <K extends keyof Project['developer']['contact']>(k: K, v: Project['developer']['contact'][K]) =>
    setP((x) => ({ ...x, developer: { ...x.developer, contact: { ...x.developer.contact, [k]: v } } }))
  const social = (name: 'facebook' | 'instagram') => dev.socials.find((s) => s.name === name)?.url ?? ''
  const setSocial = (name: 'facebook' | 'instagram', url: string) =>
    upDev('socials', [...dev.socials.filter((s) => s.name !== name), ...(url ? [{ name, url }] : [])])

  const loadFiles = async (files: FileList | null) => {
    if (!files?.length) return
    try {
      const items = await Promise.all([...files].map(async (f) => JSON.parse(await f.text()) as BuildingSpec | ComplexSpec))
      for (const it of items) if (!('buildings' in it) && !('plan' in it)) throw new Error('bad')
      const m = toModel(items)
      if (!unitCount(m)) return setMsg(tx.emptyModel)
      setModel(m)
      setModelState('changed')
      setMsg('')
    } catch {
      setMsg(tx.badJson)
    }
  }
  const fromBrowser = () => {
    try {
      const raw = localStorage.getItem('apt3d-building-v1')
      if (!raw) return setMsg(tx.noModel)
      const m = toModel([JSON.parse(raw)])
      if (!unitCount(m)) return setMsg(tx.emptyModel)
      setModel(m)
      setModelState('changed')
    } catch {
      setMsg(tx.badJson)
    }
  }

  const save = async () => {
    const slug = p.slug.trim()
    if (!/^[a-z0-9-]{2,40}$/.test(slug)) return setMsg(tx.badSlug)
    if (isNew && (taken.includes(slug) || BUILT_IN_SLUGS.includes(slug))) return setMsg(tx.slugTaken)
    if (published && !model) return setMsg(tx.needModel)
    if (published && model && !unitCount(model)) return setMsg(tx.emptyModel)
    setBusy(true)
    setMsg(tx.saving)
    try {
      const packed = modelState === 'changed' ? (model ? await pack(model) : null) : modelState === 'none' && !isNew ? null : undefined
      await putProject(slug, { project: { ...p, slug }, model: packed, published, sort })
      setMsg(tx.saved)
      if (slug === DEFAULT_PROJECT.slug) {
        alert(tx.reloadHint)
        window.location.reload()
        return
      }
      onClose(true)
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pj-editor">
      <div className="adm-bar">
        <h2>{isNew ? tx.add.replace('+ ', '') : p.name.mn || p.slug}</h2>
        <div className="adm-actions">
          <button onClick={() => onClose(false)}>{tx.cancel}</button>
          <button className="adm-primary" disabled={busy} onClick={save}>
            {tx.save}
          </button>
        </div>
      </div>
      {msg && <p className={msg === tx.saved ? 'adm-ok' : msg === tx.saving ? 'adm-muted' : 'adm-err'}>{msg}</p>}

      <section className="pj-sec">
        <h3>{tx.basics}</h3>
        <div className="pj-grid">
          {isNew ? <Field label={tx.slug} value={p.slug} onChange={(v) => up('slug', v.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} /> : <Field label={tx.slug} value={p.slug} onChange={() => {}} />}
          <label className="pj-field">
            <span>{tx.status}</span>
            <select value={p.status} onChange={(e) => up('status', e.target.value as Project['status'])}>
              <option value="selling">{tx.selling}</option>
              <option value="coming">{tx.coming}</option>
            </select>
          </label>
          <LField label={tx.name} value={p.name} onChange={(v) => up('name', v)} />
          <LField label={tx.tagline} value={p.tagline} onChange={(v) => up('tagline', v)} />
          <LField label={tx.district} value={p.district} onChange={(v) => up('district', v)} />
          <LField label={tx.delivery} value={p.delivery} onChange={(v) => up('delivery', v)} />
          <Field label={tx.lat} type="number" value={p.location?.lat ?? ''} onChange={(v) => up('location', v ? { lat: Number(v), lon: p.location?.lon ?? 106.9 } : undefined)} />
          <Field label={tx.lon} type="number" value={p.location?.lon ?? ''} onChange={(v) => up('location', v ? { lat: p.location?.lat ?? 47.9, lon: Number(v) } : undefined)} />
          <Field label={tx.sort} type="number" value={sort} onChange={(v) => setSort(Number(v) || 0)} />
        </div>
      </section>

      <section className="pj-sec">
        <h3>{tx.cover}</h3>
        <div className="pj-cover">
          {p.cover ? <img src={p.cover} alt="" /> : <div className="pj-cover-empty">—</div>}
          <label className="pj-file">
            {tx.coverPick}
            <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && up('cover', await coverFrom(e.target.files[0]))} />
          </label>
        </div>
      </section>

      <section className="pj-sec">
        <h3>{tx.model}</h3>
        <p className="adm-muted">{tx.modelHelp}</p>
        <p className="adm-muted">{tx.fromImageHelp}</p>
        <p>{modelState === 'loading' ? '…' : model ? (unitCount(model) ? <b>{modelSummary(model, tx)}</b> : <span className="adm-warn">{tx.emptyModel}</span>) : <span className="adm-warn">{tx.noModel}</span>}</p>
        <div className="adm-actions">
          <a className="pj-file" href="#/import" target="_blank" rel="noopener">
            {tx.fromImage} ↗
          </a>
          <label className="pj-file">
            {tx.upload}
            <input type="file" accept=".json,application/json" multiple onChange={(e) => loadFiles(e.target.files)} />
          </label>
          <button onClick={fromBrowser}>{tx.fromBrowser}</button>
          <button
            onClick={() => {
              setModel(structuredClone(REAL_COMPLEX))
              setModelState('changed')
            }}
          >
            {tx.copySample}
          </button>
          {model && (
            <button
              className="adm-danger"
              onClick={() => {
                setModel(null)
                setModelState(isNew ? 'none' : 'changed')
                setPublished(false)
              }}
            >
              {tx.removeModel}
            </button>
          )}
        </div>
      </section>

      <section className="pj-sec">
        <h3>{tx.developer}</h3>
        <div className="pj-grid">
          <Field label={tx.company} value={dev.name} onChange={(v) => upDev('name', v)} />
          <Field label={tx.founded} type="number" value={dev.founded} onChange={(v) => upDev('founded', Number(v) || 0)} />
          <Field label={tx.delivered} type="number" value={dev.delivered} onChange={(v) => upDev('delivered', Number(v) || 0)} />
          <Field label={tx.built} type="number" value={dev.apartmentsBuilt} onChange={(v) => upDev('apartmentsBuilt', Number(v) || 0)} />
          <Field label={tx.phone} value={dev.contact.phone} onChange={(v) => upContact('phone', v)} />
          <Field label={tx.phone2} value={dev.contact.phone2 ?? ''} onChange={(v) => upContact('phone2', v || undefined)} />
          <Field label={tx.email} value={dev.contact.email} onChange={(v) => upContact('email', v)} />
          <Field label={tx.mapUrl} value={dev.contact.mapUrl} onChange={(v) => upContact('mapUrl', v)} />
          <Field label="Facebook" value={social('facebook')} onChange={(v) => setSocial('facebook', v)} />
          <Field label="Instagram" value={social('instagram')} onChange={(v) => setSocial('instagram', v)} />
        </div>
        <LField label={tx.about} area value={dev.about} onChange={(v) => upDev('about', v)} />
        <LField label={tx.address} value={dev.contact.address} onChange={(v) => upContact('address', v)} />
        <LField label={tx.hours} value={dev.contact.hours} onChange={(v) => upContact('hours', v)} />
      </section>

      <section className="pj-sec">
        <h3>{tx.highlights}</h3>
        <Rows
          tx={tx}
          rows={p.highlights}
          onChange={(v) => up('highlights', v)}
          make={() => ({ icon: '✨', title: blankL(), text: blankL() })}
          render={(r, set) => (
            <>
              <Field label={tx.icon} value={r.icon} onChange={(v) => set({ ...r, icon: v })} />
              <LField label={tx.title} value={r.title} onChange={(v) => set({ ...r, title: v })} />
              <LField label={tx.text} value={r.text} onChange={(v) => set({ ...r, text: v })} />
            </>
          )}
        />
      </section>

      <section className="pj-sec">
        <h3>{tx.buying}</h3>
        <Rows
          tx={tx}
          rows={p.buying}
          onChange={(v) => up('buying', v)}
          make={() => ({ title: blankL(), text: blankL() })}
          render={(r, set) => (
            <>
              <LField label={tx.title} value={r.title} onChange={(v) => set({ ...r, title: v })} />
              <LField label={tx.text} area value={r.text} onChange={(v) => set({ ...r, text: v })} />
            </>
          )}
        />
      </section>

      <section className="pj-sec">
        <h3>{tx.faq}</h3>
        <Rows
          tx={tx}
          rows={p.faq}
          onChange={(v) => up('faq', v)}
          make={() => ({ q: blankL(), a: blankL() })}
          render={(r, set) => (
            <>
              <LField label={tx.q} value={r.q} onChange={(v) => set({ ...r, q: v })} />
              <LField label={tx.a} area value={r.a} onChange={(v) => set({ ...r, a: v })} />
            </>
          )}
        />
      </section>

      <section className="pj-sec">
        <div className="adm-bar">
          <h3>{tx.loans}</h3>
          <button onClick={() => up('loans', structuredClone(LOAN_PRESETS))}>{tx.defaults}</button>
        </div>
        <Rows<LoanPreset>
          tx={tx}
          rows={p.loans ?? []}
          onChange={(v) => up('loans', v)}
          make={() => ({ name: blankL(), rate: 12, minDown: 30, maxYears: 20 })}
          render={(r, set) => (
            <>
              <LField label={tx.name} value={r.name} onChange={(v) => set({ ...r, name: v })} />
              <div className="pj-grid four">
                <Field label={tx.rate} type="number" value={r.rate} onChange={(v) => set({ ...r, rate: Number(v) || 0 })} />
                <Field label={tx.minDown} type="number" value={r.minDown} onChange={(v) => set({ ...r, minDown: Number(v) || 0 })} />
                <Field label={tx.maxYears} type="number" value={r.maxYears} onChange={(v) => set({ ...r, maxYears: Number(v) || 1 })} />
                <Field label={tx.maxLoan} type="number" value={r.maxLoan ?? ''} onChange={(v) => set({ ...r, maxLoan: Number(v) || undefined })} />
              </div>
            </>
          )}
        />
      </section>

      <section className="pj-sec pj-publish">
        <label className="pj-check">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> {tx.publish}
        </label>
        <button className="adm-primary" disabled={busy} onClick={save}>
          {tx.save}
        </button>
      </section>
    </div>
  )
}

// ---------- list ----------
export function ProjectsTab({ lang, onAuthFail }: { lang: Lang; onAuthFail: () => void }) {
  const tx = T[lang]
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  const [err, setErr] = useState('')
  const [editing, setEditing] = useState<{ p: Project; isNew: boolean; published: boolean; sort: number } | null>(null)

  const load = () =>
    getProjects()
      .then(setRows)
      .catch((e) => (e instanceof ApiError && e.status === 401 ? onAuthFail() : setErr(tx.noServer)))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const taken = useMemo(() => (rows ?? []).map((r) => r.project.slug), [rows])
  const manage = (slug: string) => {
    setAdminProject(slug)
    window.location.reload()
  }

  if (editing)
    return (
      <Editor
        tx={tx}
        initial={editing.p}
        isNew={editing.isNew}
        published={editing.published}
        sort={editing.sort}
        taken={taken}
        onClose={(saved) => {
          setEditing(null)
          if (saved) void load()
        }}
      />
    )

  const builtIn = PROJECTS.filter((p) => BUILT_IN_SLUGS.includes(p.slug))
  return (
    <div className="pj">
      <div className="adm-bar">
        <h2>{tx.projects}</h2>
        <button className="adm-primary" onClick={() => setEditing({ p: newProject(), isNew: true, published: false, sort: (rows?.length ?? 0) + 1 })}>
          {tx.add}
        </button>
      </div>
      {err && <p className="adm-err">{err}</p>}
      <div className="pj-list">
        {builtIn.map((p) => (
          <ProjectCard key={p.slug} tx={tx} p={p} badge={tx.builtIn} onManage={() => manage(p.slug)} />
        ))}
        {(rows ?? []).map((r) => (
          <ProjectCard
            key={r.project.slug}
            tx={tx}
            p={r.project}
            badge={r.published ? tx.published : tx.draft}
            good={r.published}
            info={r.modelSize ? `3D ${(r.modelSize / 1024).toFixed(0)} KB` : tx.noModel}
            onEdit={() => setEditing({ p: { ...newProject(), ...r.project, developer: { ...newProject().developer, ...r.project.developer } }, isNew: false, published: r.published, sort: r.sort })}
            onManage={() => manage(r.project.slug)}
            onDelete={async () => {
              if (!confirm(tx.confirmDel)) return
              await deleteProject(r.project.slug)
              void load()
            }}
          />
        ))}
      </div>
    </div>
  )
}

function ProjectCard({ tx, p, badge, good, info, onEdit, onManage, onDelete }: { tx: Tx; p: Project; badge: string; good?: boolean; info?: string; onEdit?: () => void; onManage: () => void; onDelete?: () => void }) {
  const active = DEFAULT_PROJECT.slug === p.slug
  return (
    <article className={`pj-card${active ? ' on' : ''}`}>
      <img src={p.cover ?? '/img/site.jpg'} alt="" />
      <div>
        <h3>
          {p.name.mn || p.slug} <span className={`pj-badge${good ? ' good' : ''}`}>{badge}</span>
        </h3>
        <p className="adm-muted">
          #{p.slug}
          {info ? ` · ${info}` : ''}
        </p>
        <div className="adm-actions">
          {onEdit && <button onClick={onEdit}>{tx.edit}</button>}
          {active ? <span className="pj-badge good">{tx.managing}</span> : <button onClick={onManage}>{tx.manage}</button>}
          <a href={`#/p/${p.slug}`} target="_blank" rel="noreferrer">
            {tx.view}
          </a>
          {onDelete && (
            <button className="adm-danger" onClick={onDelete}>
              {tx.del}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
