import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEFAULT_PROJECT } from '../content/site'
import { ReservationsTab } from './ReservationsTab'
import { ProjectsTab } from './ProjectsTab'
import { BUILDINGS, MULTI, SCOPE, formatMNT, type UnitStatus } from '../data/building'
import { basePricePerM2, refreshLive } from '../data/live'
import { unitLink } from '../route'
import { useStore } from '../store'
import { ApiError, LEAD_STATUSES, deleteLead, getHealth, getLeads, getToken, getUnits, login, logout, patchLead, putUnits, type Health, type Lead, type LeadStatus, type UnitRow } from './api'
import './admin.css'

const TXT = {
  mn: {
    title: 'Удирдлага',
    viewer: '← Сайт руу',
    password: 'Нууц үг',
    signIn: 'Нэвтрэх',
    wrong: 'Нууц үг буруу байна.',
    noPassword: 'Сервер дээр админ нууц үг тохируулаагүй байна. «Тохиргоо» хэсгийг үзнэ үү.',
    noServer: 'Сервертэй холбогдож чадсангүй.',
    logout: 'Гарах',
    leads: 'Хүсэлтүүд',
    units: 'Байрнууд',
    setup: 'Тохиргоо',
    refresh: 'Шинэчлэх',
    csv: 'CSV татах',
    all: 'Бүгд',
    none: 'Хүсэлт алга.',
    date: 'Огноо',
    name: 'Нэр',
    phone: 'Утас',
    apartment: 'Байр',
    message: 'Тайлбар',
    status: 'Төлөв',
    note: 'Тэмдэглэл',
    del: 'Устгах',
    sure: 'Устгах уу?',
    general: 'Ерөнхий',
    topicDeveloper: 'Хөгжүүлэгч / компани',
    topicLease: 'Түрээс',
    topicProject: 'Төслийн асуулт',
    lead: { new: 'Шинэ', contacted: 'Холбогдсон', viewing: 'Үзлэг товлосон', won: 'Гэрээ хийсэн', lost: 'Татгалзсан' } as Record<LeadStatus, string>,
    unit: { available: 'Боломжтой', reserved: 'Захиалагдсан', sold: 'Зарагдсан' } as Record<UnitStatus, string>,
    building: 'Байр',
    floor: 'Давхар',
    floorN: '{n} давхар',
    buildingN: '{n}-р байр',
    allFloors: 'Бүх давхар',
    rooms: 'Өрөө',
    area: 'Талбай',
    ppm: '1 м² үнэ (₮)',
    total: 'Нийт үнэ (₮)',
    auto: 'автомат',
    save: 'Хадгалах ({n})',
    saved: 'Хадгаллаа.',
    nothing: 'Өөрчлөлт алга',
    bulk: 'Харагдаж буй бүх байрт:',
    setStatus: 'Төлөв тавих',
    setPpm: '1 м² үнэ тавих',
    apply: 'Хэрэглэх',
    unsaved: 'Хадгалаагүй өөрчлөлт байна',
    db: 'Өгөгдлийн сан',
    adminPw: 'Админ нууц үг',
    telegram: 'Telegram мэдэгдэл',
    ok: 'Бэлэн',
    missing: 'Тохируулаагүй',
    howTo: 'Cloudflare дээр тохируулах',
    expired: 'Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.',
  },
  en: {
    title: 'Admin',
    viewer: '← Site',
    password: 'Password',
    signIn: 'Sign in',
    wrong: 'Wrong password.',
    noPassword: 'No admin password is set on the server yet. See Setup below.',
    noServer: 'Could not reach the server.',
    logout: 'Sign out',
    leads: 'Requests',
    units: 'Apartments',
    setup: 'Setup',
    refresh: 'Refresh',
    csv: 'Download CSV',
    all: 'All',
    none: 'No requests yet.',
    date: 'Date',
    name: 'Name',
    phone: 'Phone',
    apartment: 'Apartment',
    message: 'Message',
    status: 'Status',
    note: 'Note',
    del: 'Delete',
    sure: 'Delete?',
    general: 'General',
    topicDeveloper: 'Developer / company',
    topicLease: 'Lease',
    topicProject: 'Project question',
    lead: { new: 'New', contacted: 'Contacted', viewing: 'Viewing booked', won: 'Signed', lost: 'Lost' } as Record<LeadStatus, string>,
    unit: { available: 'Available', reserved: 'Reserved', sold: 'Sold' } as Record<UnitStatus, string>,
    building: 'Building',
    floor: 'Floor',
    floorN: 'Floor {n}',
    buildingN: 'Building {n}',
    allFloors: 'All floors',
    rooms: 'Rooms',
    area: 'Area',
    ppm: 'Price per m² (₮)',
    total: 'Total price (₮)',
    auto: 'auto',
    save: 'Save ({n})',
    saved: 'Saved.',
    nothing: 'No changes',
    bulk: 'For all apartments shown:',
    setStatus: 'Set status',
    setPpm: 'Set price per m²',
    apply: 'Apply',
    unsaved: 'You have unsaved changes',
    db: 'Database',
    adminPw: 'Admin password',
    telegram: 'Telegram notifications',
    ok: 'Ready',
    missing: 'Not set',
    howTo: 'How to set this up in Cloudflare',
    expired: 'Your session expired. Please sign in again.',
  },
}
type T = (typeof TXT)['mn']
const f = (s: string, n: string | number) => s.replace('{n}', String(n))
/** 2026-12-15 07:20 in local time */
const fmtDate = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

// ---------------- login ----------------
function Login({ tx, onDone, health }: { tx: T; onDone: () => void; health: Health | null | 'down' }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="adm-login"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setErr('')
        try {
          await login(pw)
          onDone()
        } catch (x) {
          setErr(x instanceof ApiError ? (x.status === 401 ? tx.wrong : x.status === 503 ? tx.noPassword : tx.noServer) : tx.noServer)
        } finally {
          setBusy(false)
        }
      }}
    >
      <h1>{tx.title}</h1>
      <input type="password" autoFocus placeholder={tx.password} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
      <button className="adm-primary" disabled={busy || !pw}>
        {tx.signIn}
      </button>
      {err && <p className="adm-err">{err}</p>}
      {health === 'down' && <p className="adm-err">{tx.noServer}</p>}
      {health && health !== 'down' && !health.admin && <SetupHelp tx={tx} health={health} />}
    </form>
  )
}

// ---------------- leads ----------------
function csvOf(leads: Lead[]) {
  const cols: (keyof Lead)[] = ['id', 'created_at', 'topic', 'name', 'phone', 'building', 'unit', 'message', 'status', 'note', 'page']
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  return '﻿' + [cols.join(','), ...leads.map((l) => cols.map((c) => esc(l[c])).join(','))].join('\n')
}

function LeadsTab({ tx, onAuthFail }: { tx: T; onAuthFail: () => void }) {
  const [leads, setLeads] = useState<Lead[] | null>(null)
  const [filter, setFilter] = useState<LeadStatus | 'all'>('all')
  const [confirm, setConfirm] = useState<number | null>(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    try {
      setLeads(await getLeads())
      setErr('')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onAuthFail()
      else setErr(tx.noServer)
    }
  }, [onAuthFail, tx])
  useEffect(() => {
    void load()
    const id = setInterval(() => document.visibilityState === 'visible' && void load(), 30_000)
    return () => clearInterval(id)
  }, [load])

  const update = async (id: number, patch: { status?: LeadStatus; note?: string }) => {
    setLeads((ls) => ls?.map((l) => (l.id === id ? { ...l, ...patch } : l)) ?? null)
    try {
      await patchLead(id, patch)
    } catch {
      setErr(tx.noServer)
    }
  }

  if (!leads) return <p className="adm-muted">{err || '…'}</p>
  const counts = Object.fromEntries(LEAD_STATUSES.map((s) => [s, leads.filter((l) => l.status === s).length])) as Record<LeadStatus, number>
  const shown = filter === 'all' ? leads : leads.filter((l) => l.status === filter)

  return (
    <section>
      <div className="adm-bar">
        <div className="adm-chips">
          <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
            {tx.all} · {leads.length}
          </button>
          {LEAD_STATUSES.map((s) => (
            <button key={s} className={`${filter === s ? 'on' : ''} st-${s}`} onClick={() => setFilter(s)}>
              {tx.lead[s]} · {counts[s]}
            </button>
          ))}
        </div>
        <div className="adm-actions">
          <button onClick={() => void load()}>{tx.refresh}</button>
          <button
            onClick={() => {
              const a = document.createElement('a')
              a.href = URL.createObjectURL(new Blob([csvOf(leads)], { type: 'text/csv;charset=utf-8' }))
              a.download = `requests-${new Date().toISOString().slice(0, 10)}.csv`
              a.click()
            }}
          >
            {tx.csv}
          </button>
        </div>
      </div>
      {err && <p className="adm-err">{err}</p>}
      {shown.length === 0 ? (
        <p className="adm-muted">{tx.none}</p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>{tx.date}</th>
                <th>{tx.name}</th>
                <th>{tx.phone}</th>
                <th>{tx.apartment}</th>
                <th>{tx.message}</th>
                <th>{tx.status}</th>
                <th>{tx.note}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} className={l.status === 'new' ? 'is-new' : ''}>
                  <td className="nowrap">{fmtDate(l.created_at)}</td>
                  <td>{l.name}</td>
                  <td className="nowrap">
                    <a href={`tel:${l.phone.replace(/\s/g, '')}`}>{l.phone}</a>
                  </td>
                  <td className="nowrap">
                    {l.unit ? (
                      <a href={unitLink('', l.building ?? BUILDINGS[0].id, l.unit)} target="_blank" rel="noreferrer">
                        {l.topic === 'lease' ? <span className="adm-topic dev">{tx.topicLease}</span> : MULTI && l.building ? `${f(tx.buildingN, l.building)} · ` : ''}
                        {l.unit}
                      </a>
                    ) : l.topic === 'developer' ? (
                      <span className="adm-topic dev">{tx.topicDeveloper}</span>
                    ) : l.topic === 'project' ? (
                      <span className="adm-topic">{tx.topicProject}</span>
                    ) : (
                      tx.general
                    )}
                  </td>
                  <td className="msg">{l.message}</td>
                  <td>
                    <select className={`st-${l.status}`} value={l.status} onChange={(e) => void update(l.id, { status: e.target.value as LeadStatus })}>
                      {LEAD_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {tx.lead[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <textarea
                      rows={1}
                      defaultValue={l.note ?? ''}
                      onBlur={(e) => e.target.value !== (l.note ?? '') && void update(l.id, { note: e.target.value })}
                    />
                  </td>
                  <td>
                    {confirm === l.id ? (
                      <button
                        className="adm-danger"
                        onClick={async () => {
                          setConfirm(null)
                          setLeads((ls) => ls?.filter((x) => x.id !== l.id) ?? null)
                          await deleteLead(l.id).catch(() => setErr(tx.noServer))
                        }}
                      >
                        {tx.sure}
                      </button>
                    ) : (
                      <button className="adm-ghost" onClick={() => setConfirm(l.id)}>
                        {tx.del}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// ---------------- apartments ----------------
type Row = { status: UnitStatus; pricePerM2: number; price: number | null; note: string | null }

function UnitsTab({ tx, onAuthFail }: { tx: T; onAuthFail: () => void }) {
  const [server, setServer] = useState<Map<string, UnitRow> | null>(null)
  const [edits, setEdits] = useState<Map<string, Row>>(new Map())
  const [bId, setBId] = useState(BUILDINGS[0].id)
  const [floor, setFloor] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [bulkStatus, setBulkStatus] = useState<UnitStatus>('available')
  const [bulkPpm, setBulkPpm] = useState('')

  useEffect(() => {
    getUnits()
      // rows of this project only (admin-added projects store buildings as "<project>:<id>")
      .then((us) => setServer(new Map(us.filter((u) => (SCOPE ? u.b.startsWith(SCOPE) : !u.b.includes(':'))).map((u) => [`${u.b.slice(SCOPE.length)}/${u.u}`, { ...u, b: u.b.slice(SCOPE.length) }]))))
      .catch((e) => (e instanceof ApiError && e.status === 401 ? onAuthFail() : setMsg(tx.noServer)))
  }, [onAuthFail, tx])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (edits.size) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [edits])

  const b = BUILDINGS.find((x) => x.id === bId) ?? BUILDINGS[0]
  const units = useMemo(() => b.units.filter((u) => floor === null || u.floor === floor).sort((a, c) => c.floor - a.floor || a.slot.localeCompare(c.slot)), [b, floor])

  const current = (unitId: string): Row => {
    const key = `${b.id}/${unitId}`
    const e = edits.get(key)
    if (e) return e
    const s = server?.get(key)
    return { status: s?.status ?? 'available', pricePerM2: s?.pricePerM2 ?? basePricePerM2(b.id, unitId), price: s?.price ?? null, note: s?.note ?? null }
  }
  const edit = (unitId: string, patch: Partial<Row>) => setEdits((m) => new Map(m).set(`${b.id}/${unitId}`, { ...current(unitId), ...patch }))

  const save = async () => {
    const items: UnitRow[] = [...edits.entries()].map(([key, r]) => {
      const [bb, uu] = key.split('/')
      const baseP = basePricePerM2(bb, uu)
      return { b: bb, u: uu, status: r.status, pricePerM2: r.pricePerM2 !== baseP ? r.pricePerM2 : null, price: r.price, note: r.note }
    })
    try {
      await putUnits(items.map((it) => ({ ...it, b: SCOPE + it.b })))
      setServer((m) => {
        const next = new Map(m)
        for (const it of items) next.set(`${it.b}/${it.u}`, it)
        return next
      })
      setEdits(new Map())
      setMsg(tx.saved)
      void refreshLive()
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onAuthFail()
      else setMsg(tx.noServer)
    }
  }

  if (!server) return <p className="adm-muted">{msg || '…'}</p>
  const tally = { available: 0, reserved: 0, sold: 0 }
  for (const u of b.units) tally[current(u.id).status]++

  return (
    <section>
      <div className="adm-bar">
        <div className="adm-filters">
          {MULTI && (
            <select
              value={bId}
              onChange={(e) => {
                setBId(e.target.value)
                setFloor(null)
              }}
            >
              {BUILDINGS.map((x) => (
                <option key={x.id} value={x.id}>
                  {f(tx.buildingN, x.label)}
                </option>
              ))}
            </select>
          )}
          <select value={floor ?? ''} onChange={(e) => setFloor(e.target.value ? +e.target.value : null)}>
            <option value="">{tx.allFloors}</option>
            {b.floors
              .filter((fl) => fl.units.length)
              .map((fl) => (
                <option key={fl.number} value={fl.number}>
                  {f(tx.floorN, fl.number)}
                </option>
              ))}
          </select>
          <span className="adm-tally">
            <i className="st-available" /> {tally.available} <i className="st-reserved" /> {tally.reserved} <i className="st-sold" /> {tally.sold}
          </span>
        </div>
        <div className="adm-actions">
          {edits.size > 0 && <span className="adm-warn">{tx.unsaved}</span>}
          <button className="adm-primary" disabled={!edits.size} onClick={() => void save()}>
            {edits.size ? f(tx.save, edits.size) : tx.nothing}
          </button>
        </div>
      </div>
      <div className="adm-bulk">
        <span>{tx.bulk}</span>
        <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value as UnitStatus)}>
          {(['available', 'reserved', 'sold'] as const).map((s) => (
            <option key={s} value={s}>
              {tx.unit[s]}
            </option>
          ))}
        </select>
        <button onClick={() => setEdits((m) => { const n = new Map(m); for (const u of units) n.set(`${b.id}/${u.id}`, { ...current(u.id), status: bulkStatus }); return n })}>
          {tx.setStatus}
        </button>
        <input inputMode="numeric" placeholder={tx.ppm} value={bulkPpm} onChange={(e) => setBulkPpm(e.target.value.replace(/[^\d]/g, ''))} />
        <button
          disabled={!bulkPpm}
          onClick={() => setEdits((m) => { const n = new Map(m); for (const u of units) n.set(`${b.id}/${u.id}`, { ...current(u.id), pricePerM2: +bulkPpm, price: null }); return n })}
        >
          {tx.setPpm}
        </button>
      </div>
      {msg && <p className={msg === tx.saved ? 'adm-ok' : 'adm-err'}>{msg}</p>}
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>{tx.apartment}</th>
              <th>{tx.floor}</th>
              <th>{tx.rooms}</th>
              <th>{tx.area}</th>
              <th>{tx.status}</th>
              <th>{tx.ppm}</th>
              <th>{tx.total}</th>
              <th>{tx.note}</th>
            </tr>
          </thead>
          <tbody>
            {units.map((u) => {
              const r = current(u.id)
              const dirty = edits.has(`${b.id}/${u.id}`)
              const auto = Math.round(u.area * r.pricePerM2)
              return (
                <tr key={u.id} className={dirty ? 'is-dirty' : ''}>
                  <td>
                    <b>{u.id}</b>
                  </td>
                  <td>{u.floor}</td>
                  <td>{u.roomCount}</td>
                  <td className="nowrap">{u.area} м²</td>
                  <td>
                    <select className={`st-${r.status}`} value={r.status} onChange={(e) => edit(u.id, { status: e.target.value as UnitStatus })}>
                      {(['available', 'reserved', 'sold'] as const).map((s) => (
                        <option key={s} value={s}>
                          {tx.unit[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input className="num" inputMode="numeric" value={r.pricePerM2} onChange={(e) => edit(u.id, { pricePerM2: +e.target.value.replace(/[^\d]/g, '') || 0 })} />
                  </td>
                  <td>
                    <input
                      className="num"
                      inputMode="numeric"
                      placeholder={`${formatMNT(auto)} · ${tx.auto}`}
                      value={r.price ?? ''}
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^\d]/g, '')
                        edit(u.id, { price: v ? +v : null })
                      }}
                    />
                  </td>
                  <td>
                    <input value={r.note ?? ''} onChange={(e) => edit(u.id, { note: e.target.value || null })} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ---------------- setup ----------------
function SetupHelp({ tx, health }: { tx: T; health: Health }) {
  const lang = useStore((s) => s.lang)
  const Row = ({ label, ok }: { label: string; ok: boolean }) => (
    <li className={ok ? 'good' : 'bad'}>
      <span>{label}</span>
      <b>{ok ? tx.ok : tx.missing}</b>
    </li>
  )
  return (
    <div className="adm-setup">
      <ul>
        <Row label={tx.db} ok={health.db} />
        <Row label={tx.adminPw} ok={health.admin} />
        <Row label={tx.telegram} ok={health.telegram} />
      </ul>
      <h3>{tx.howTo}</h3>
      {lang === 'mn' ? (
        <ol>
          <li>
            Cloudflare → <b>Workers &amp; Pages</b> → <b>apartment3d</b> → <b>Settings</b> → <b>Variables and Secrets</b> → <b>Add</b>.
          </li>
          <li>
            Төрлийг <b>Secret</b> болгоод <code>ADMIN_PASSWORD</code> нэртэй урт нууц үг нэмнэ. Энэ нь энэ хуудасны нууц үг.
          </li>
          <li>
            Telegram (заавал биш): Telegram дээр <b>@BotFather</b>-д <code>/newbot</code> гэж бичээд бот үүсгэнэ, өгсөн token-ийг <code>TELEGRAM_BOT_TOKEN</code> нэрээр нэмнэ. Ботоо
            хүсэлт хүлээн авах группт нэмээд, группын chat id-г <code>TELEGRAM_CHAT_ID</code> нэрээр нэмнэ.
          </li>
          <li>Хадгалсны дараа хуудсаа шинэчилнэ.</li>
        </ol>
      ) : (
        <ol>
          <li>
            Cloudflare → <b>Workers &amp; Pages</b> → <b>apartment3d</b> → <b>Settings</b> → <b>Variables and Secrets</b> → <b>Add</b>.
          </li>
          <li>
            Choose type <b>Secret</b>, name <code>ADMIN_PASSWORD</code>, and a long password. That is the password for this page.
          </li>
          <li>
            Telegram (optional): message <b>@BotFather</b> with <code>/newbot</code>, add the token it gives you as <code>TELEGRAM_BOT_TOKEN</code>. Add the bot to the group that should
            get requests and add that group's chat id as <code>TELEGRAM_CHAT_ID</code>.
          </li>
          <li>Save, then reload this page.</li>
        </ol>
      )}
    </div>
  )
}

// ---------------- page ----------------
export function AdminPage() {
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  const tx = TXT[lang]
  const [authed, setAuthed] = useState(!!getToken())
  const [tab, setTab] = useState<'leads' | 'reservations' | 'units' | 'projects' | 'setup'>('leads')
  const [health, setHealth] = useState<Health | null | 'down'>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setHealth('down'))
  }, [])
  const onAuthFail = useCallback(() => {
    logout()
    setAuthed(false)
    setNotice(tx.expired)
  }, [tx])

  return (
    <div className="adm">
      <header className="adm-top">
        <a href="#/">{tx.viewer}</a>
        <b>{tx.title}</b>
        {authed && <span className="pj-badge good">{DEFAULT_PROJECT.name[lang] || DEFAULT_PROJECT.slug}</span>}
        {authed && (
          <nav className="adm-tabs">
            {(['leads', 'reservations', 'units', 'projects', 'setup'] as const).map((k) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                {k === 'projects' ? (lang === 'mn' ? 'Төслүүд' : 'Projects') : k === 'reservations' ? (lang === 'mn' ? 'Захиалга' : 'Reservations') : tx[k]}
              </button>
            ))}
          </nav>
        )}
        <div className="adm-right">
          {(['mn', 'en'] as const).map((l) => (
            <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
          {authed && (
            <button
              onClick={() => {
                logout()
                setAuthed(false)
              }}
            >
              {tx.logout}
            </button>
          )}
        </div>
      </header>
      <main className="adm-main">
        {!authed ? (
          <>
            {notice && <p className="adm-warn center">{notice}</p>}
            <Login
              tx={tx}
              health={health}
              onDone={() => {
                setAuthed(true)
                setNotice('')
              }}
            />
          </>
        ) : tab === 'leads' ? (
          <LeadsTab tx={tx} onAuthFail={onAuthFail} />
        ) : tab === 'reservations' ? (
          <ReservationsTab lang={lang} onAuthFail={onAuthFail} />
        ) : tab === 'units' ? (
          <UnitsTab tx={tx} onAuthFail={onAuthFail} />
        ) : tab === 'projects' ? (
          <ProjectsTab lang={lang} onAuthFail={onAuthFail} />
        ) : health && health !== 'down' ? (
          <SetupHelp tx={tx} health={health} />
        ) : (
          <p className="adm-err">{tx.noServer}</p>
        )}
      </main>
    </div>
  )
}
