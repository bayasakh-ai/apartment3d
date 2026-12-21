/// <reference types="@cloudflare/workers-types" />
// Backend for the apartment viewer: booking requests (leads), live apartment statuses and prices,
// and a password-protected admin API. Everything else is served from the static site (env.ASSETS).

export interface Env {
  ASSETS: Fetcher
  DB: D1Database
  /** secret: password for the admin page */
  ADMIN_PASSWORD?: string
  /** secrets (optional): Telegram bot that gets a message for every new request */
  TELEGRAM_BOT_TOKEN?: string
  TELEGRAM_CHAT_ID?: string
}

const UNIT_STATUSES = ['available', 'reserved', 'sold'] as const
const LEAD_STATUSES = ['new', 'contacted', 'viewing', 'won', 'lost'] as const

// ---------- helpers ----------
const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } })
const bad = (msg: string, status = 400) => json({ error: msg }, status)

const enc = new TextEncoder()
function b64url(buf: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)))
}
async function sha256(data: string) {
  return b64url(await crypto.subtle.digest('SHA-256', enc.encode(data)))
}
/** compare without leaking timing */
function same(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

const TOKEN_HOURS = 12
async function makeToken(env: Env) {
  const exp = Date.now() + TOKEN_HOURS * 3600_000
  return `${exp}.${await hmac(`${env.ADMIN_PASSWORD}:apt3d-admin`, String(exp))}`
}
async function isAdmin(req: Request, env: Env) {
  if (!env.ADMIN_PASSWORD) return false
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const [exp, sig] = token.split('.')
  if (!exp || !sig || Number(exp) < Date.now()) return false
  return same(sig, await hmac(`${env.ADMIN_PASSWORD}:apt3d-admin`, exp))
}

// ---------- database ----------
let schemaReady = false
async function ensureSchema(db: D1Database) {
  if (schemaReady) return
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS units (
      building TEXT NOT NULL, unit TEXT NOT NULL,
      status TEXT, price_per_m2 INTEGER, price INTEGER, note TEXT,
      updated_at TEXT NOT NULL, PRIMARY KEY (building, unit))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL,
      name TEXT NOT NULL, phone TEXT NOT NULL, building TEXT, unit TEXT, message TEXT,
      status TEXT NOT NULL DEFAULT 'new', note TEXT, page TEXT, ip_hash TEXT)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS leads_created ON leads (created_at)`),
    // projects added from admin: texts as JSON, the 3D model gzipped + base64 (big)
    db.prepare(`CREATE TABLE IF NOT EXISTS projects (
      slug TEXT PRIMARY KEY, data TEXT NOT NULL, model TEXT,
      published INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`),
    // online reservations (test version: no payment, identity checked by phone)
    db.prepare(`CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL,
      project TEXT NOT NULL, building TEXT NOT NULL, unit TEXT NOT NULL, price INTEGER,
      name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT, abroad INTEGER NOT NULL DEFAULT 0, country TEXT,
      message TEXT, lang TEXT, status TEXT NOT NULL DEFAULT 'pending', note TEXT,
      verified TEXT NOT NULL DEFAULT 'phone', contract TEXT NOT NULL DEFAULT 'sample-1', page TEXT, ip_hash TEXT)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS reservations_unit ON reservations (building, unit)`),
  ])
  // added later: which form the request came from (unit, project, developer, general)
  try {
    await db.prepare('ALTER TABLE leads ADD COLUMN topic TEXT').run()
  } catch {
    /* column already exists */
  }
  schemaReady = true
}

type UnitRow = { building: string; unit: string; status: string | null; price_per_m2: number | null; price: number | null; note: string | null; updated_at: string }

async function listUnits(db: D1Database) {
  const { results } = await db.prepare('SELECT * FROM units').all<UnitRow>()
  return results.map((r) => ({ b: r.building, u: r.unit, status: r.status, pricePerM2: r.price_per_m2, price: r.price, note: r.note, updatedAt: r.updated_at }))
}

// ---------- telegram ----------
async function notifyTelegram(env: Env, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true }),
    })
  } catch {
    /* a failed notification must never lose the lead: it is already saved */
  }
}

// ---------- routes ----------
async function api(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, '')
  const method = req.method

  if (path === '/api/health') {
    let db = false
    try {
      await ensureSchema(env.DB)
      db = true
    } catch {
      db = false
    }
    return json({ ok: true, db, admin: !!env.ADMIN_PASSWORD, telegram: !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) })
  }

  await ensureSchema(env.DB)

  // public: live statuses and prices (never cached, so admin changes show at once)
  if (path === '/api/units' && method === 'GET') {
    return json({ units: await listUnits(env.DB) })
  }

  // public: booking request
  if (path === '/api/leads' && method === 'POST') {
    let body: Record<string, unknown>
    try {
      body = await req.json()
    } catch {
      return bad('invalid json')
    }
    if (typeof body.website === 'string' && body.website.trim()) return json({ ok: true }) // honeypot: bots fill hidden fields
    const name = String(body.name ?? '').trim().slice(0, 80)
    const phone = String(body.phone ?? '').trim().slice(0, 30)
    const message = String(body.message ?? '').trim().slice(0, 600)
    const building = String(body.building ?? '').slice(0, 60)
    const unit = String(body.unit ?? '').slice(0, 20)
    const page = String(body.page ?? '').slice(0, 300)
    const topic = ['unit', 'lease', 'project', 'developer', 'general'].includes(String(body.topic)) ? String(body.topic) : unit ? 'unit' : 'general'
    if (!name) return bad('name required')
    if (!/^[+\d][\d\s-]{5,}$/.test(phone)) return bad('phone invalid')

    const ip = req.headers.get('cf-connecting-ip') ?? ''
    const ipHash = ip ? (await sha256(`apt3d:${ip}`)).slice(0, 16) : null
    if (ipHash) {
      const since = new Date(Date.now() - 10 * 60_000).toISOString()
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM leads WHERE ip_hash = ? AND created_at > ?').bind(ipHash, since).first<{ n: number }>()
      if ((recent?.n ?? 0) >= 5) return bad('too many requests, try again later', 429)
    }
    const now = new Date().toISOString()
    const res = await env.DB.prepare('INSERT INTO leads (created_at, name, phone, building, unit, message, page, ip_hash, topic) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(now, name, phone, building || null, unit || null, message || null, page || null, ipHash, topic)
      .run()
    // building ids of admin-added projects look like "<project>:<building>"
    const [proj, bld] = building.includes(':') ? building.split(':') : ['', building]
    const pre = proj ? `${proj} · ` : ''
    const where = topic === 'lease' ? `${pre}ТҮРЭЭС: үйлчилгээний төв, ${unit}` : unit ? `${pre}${bld ? `${bld}-р байр, ` : ''}${unit} тоот` : topic === 'developer' ? 'хөгжүүлэгч / компани' : topic === 'project' ? 'төслийн ерөнхий асуулт' : 'ерөнхий'
    ctx.waitUntil(notifyTelegram(env, `🏠 Шинэ хүсэлт: ${where}\n👤 ${name}\n📞 ${phone}${message ? `\n💬 ${message}` : ''}${page ? `\n🔗 ${page}` : ''}`))
    return json({ ok: true, id: res.meta.last_row_id })
  }

  // public: online reservation (test version)
  if (path === '/api/reservations' && method === 'POST') {
    let body: Record<string, unknown>
    try {
      body = await req.json()
    } catch {
      return bad('invalid json')
    }
    if (typeof body.website === 'string' && body.website.trim()) return json({ ok: true, ref: 'R-0' })
    const name = String(body.name ?? '').trim().slice(0, 80)
    const phone = String(body.phone ?? '').trim().slice(0, 30)
    const email = String(body.email ?? '').trim().slice(0, 120)
    const project = String(body.project ?? '').slice(0, 40)
    const building = String(body.building ?? '').slice(0, 60)
    const unit = String(body.unit ?? '').slice(0, 20)
    const abroad = body.abroad === true
    const country = String(body.country ?? '').trim().slice(0, 60)
    const message = String(body.note ?? '').trim().slice(0, 600)
    const lang = body.lang === 'en' ? 'en' : 'mn'
    const page = String(body.page ?? '').slice(0, 300)
    const price = Math.round(Number(body.price) || 0) || null
    if (name.length < 2) return bad('name required')
    if (!/^[+\d][\d\s-]{5,}$/.test(phone)) return bad('phone invalid')
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('email invalid')
    if (!project || !building || !unit) return bad('apartment missing')
    if (abroad && country.length < 2) return bad('country required')

    // the apartment must still be free: a sold or reserved status set in admin wins
    const st = await env.DB.prepare('SELECT status FROM units WHERE building = ? AND unit = ?').bind(building, unit).first<{ status: string | null }>()
    if (st?.status && st.status !== 'available') return bad('not available', 409)
    const open = await env.DB.prepare("SELECT COUNT(*) AS n FROM reservations WHERE building = ? AND unit = ? AND status = 'confirmed'").bind(building, unit).first<{ n: number }>()
    if ((open?.n ?? 0) > 0) return bad('not available', 409)

    const ip = req.headers.get('cf-connecting-ip') ?? ''
    const ipHash = ip ? (await sha256(`apt3d:${ip}`)).slice(0, 16) : null
    if (ipHash) {
      const since = new Date(Date.now() - 60 * 60_000).toISOString()
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM reservations WHERE ip_hash = ? AND created_at > ?').bind(ipHash, since).first<{ n: number }>()
      if ((recent?.n ?? 0) >= 5) return bad('too many requests, try again later', 429)
    }
    const now = new Date().toISOString()
    const rnd = crypto.getRandomValues(new Uint8Array(4))
    const ref = `R-${now.slice(2, 4)}${now.slice(5, 7)}-${[...rnd].map((x) => x.toString(36).padStart(2, '0')).join('').slice(0, 6).toUpperCase()}`
    await env.DB.prepare(
      'INSERT INTO reservations (ref, created_at, project, building, unit, price, name, phone, email, abroad, country, message, lang, page, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(ref, now, project, building, unit, price, name, phone, email || null, abroad ? 1 : 0, country || null, message || null, lang, page || null, ipHash)
      .run()
    const [proj, bld] = building.includes(':') ? building.split(':') : ['', building]
    const where = `${proj ? `${proj} · ` : ''}${bld ? `${bld}-р байр, ` : ''}${unit} тоот`
    ctx.waitUntil(
      notifyTelegram(
        env,
        `📝 Онлайн захиалга (туршилт) ${ref}: ${where}\n👤 ${name}\n📞 ${phone}${email ? `\n✉️ ${email}` : ''}${abroad ? `\n🌍 Гадаадад: ${country}` : ''}${message ? `\n💬 ${message}` : ''}\nДАН баталгаажуулалт: утсаар`,
      ),
    )
    return json({ ok: true, ref })
  }

  // ---------- admin ----------
  // ---- projects (public) ----
  if (path === '/api/projects' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT slug, data FROM projects WHERE published = 1 ORDER BY sort, updated_at').all<{ slug: string; data: string }>()
    return json({ projects: results.map((r) => ({ ...JSON.parse(r.data), slug: r.slug })) })
  }
  const pm = path.match(/^\/api\/projects\/([a-z0-9-]{2,40})$/)
  if (pm && method === 'GET') {
    const admin = await isAdmin(req, env)
    const row = await env.DB.prepare('SELECT slug, data, model, published FROM projects WHERE slug = ?').bind(pm[1]).first<{ slug: string; data: string; model: string | null; published: number }>()
    if (!row || (!row.published && !admin)) return bad('not found', 404)
    return json({ project: { ...JSON.parse(row.data), slug: row.slug }, model: row.model, published: !!row.published })
  }

  if (path === '/api/admin/login' && method === 'POST') {
    if (!env.ADMIN_PASSWORD) return bad('admin password is not set on the server', 503)
    const body = (await req.json().catch(() => ({}))) as { password?: string }
    await new Promise((r) => setTimeout(r, 300)) // slow down guessing
    if (!same(String(body.password ?? ''), env.ADMIN_PASSWORD)) return bad('wrong password', 401)
    return json({ token: await makeToken(env), hours: TOKEN_HOURS })
  }

  if (path.startsWith('/api/admin/')) {
    if (!(await isAdmin(req, env))) return bad('unauthorized', 401)

    if (path === '/api/admin/leads' && method === 'GET') {
      const { results } = await env.DB.prepare('SELECT id, created_at, name, phone, building, unit, message, status, note, page, topic FROM leads ORDER BY id DESC LIMIT 1000').all()
      return json({ leads: results })
    }
    const m = path.match(/^\/api\/admin\/leads\/(\d+)$/)
    if (m && method === 'PATCH') {
      const body = (await req.json().catch(() => ({}))) as { status?: string; note?: string }
      if (body.status !== undefined && !LEAD_STATUSES.includes(body.status as (typeof LEAD_STATUSES)[number])) return bad('bad status')
      await env.DB.prepare('UPDATE leads SET status = COALESCE(?, status), note = COALESCE(?, note) WHERE id = ?')
        .bind(body.status ?? null, body.note === undefined ? null : String(body.note).slice(0, 1000), Number(m[1]))
        .run()
      return json({ ok: true })
    }
    if (m && method === 'DELETE') {
      await env.DB.prepare('DELETE FROM leads WHERE id = ?').bind(Number(m[1])).run()
      return json({ ok: true })
    }

    if (path === '/api/admin/reservations' && method === 'GET') {
      const { results } = await env.DB.prepare('SELECT id, ref, created_at, project, building, unit, price, name, phone, email, abroad, country, message, lang, status, note, verified, contract FROM reservations ORDER BY id DESC LIMIT 1000').all()
      return json({ reservations: results })
    }
    const rm = path.match(/^\/api\/admin\/reservations\/(\d+)$/)
    if (rm && method === 'PATCH') {
      const body = (await req.json().catch(() => ({}))) as { status?: string; note?: string }
      if (body.status !== undefined && !['pending', 'confirmed', 'cancelled'].includes(body.status)) return bad('bad status')
      const row = await env.DB.prepare('SELECT building, unit FROM reservations WHERE id = ?').bind(Number(rm[1])).first<{ building: string; unit: string }>()
      if (!row) return bad('not found', 404)
      await env.DB.prepare('UPDATE reservations SET status = COALESCE(?, status), note = COALESCE(?, note) WHERE id = ?')
        .bind(body.status ?? null, body.note === undefined ? null : String(body.note).slice(0, 1000), Number(rm[1]))
        .run()
      // confirming marks the apartment reserved on the site; cancelling the last confirmed one frees it
      const now = new Date().toISOString()
      if (body.status === 'confirmed') {
        await env.DB.prepare(
          `INSERT INTO units (building, unit, status, updated_at) VALUES (?, ?, 'reserved', ?)
           ON CONFLICT (building, unit) DO UPDATE SET status = 'reserved', updated_at = excluded.updated_at`,
        )
          .bind(row.building, row.unit, now)
          .run()
      } else if (body.status === 'cancelled') {
        const left = await env.DB.prepare("SELECT COUNT(*) AS n FROM reservations WHERE building = ? AND unit = ? AND status = 'confirmed'").bind(row.building, row.unit).first<{ n: number }>()
        if ((left?.n ?? 0) === 0) await env.DB.prepare("UPDATE units SET status = NULL, updated_at = ? WHERE building = ? AND unit = ? AND status = 'reserved'").bind(now, row.building, row.unit).run()
      }
      return json({ ok: true })
    }

    if (path === '/api/admin/projects' && method === 'GET') {
      const { results } = await env.DB.prepare('SELECT slug, data, published, sort, updated_at, length(model) AS model_size FROM projects ORDER BY sort, updated_at').all<{ slug: string; data: string; published: number; sort: number; updated_at: string; model_size: number | null }>()
      return json({ projects: results.map((r) => ({ project: { ...JSON.parse(r.data), slug: r.slug }, published: !!r.published, sort: r.sort, updatedAt: r.updated_at, modelSize: r.model_size ?? 0 })) })
    }
    const apm = path.match(/^\/api\/admin\/projects\/([a-z0-9-]{2,40})$/)
    if (apm && method === 'PUT') {
      if (apm[1] === 'sample') return bad('this name is taken by the built-in project')
      const body = (await req.json().catch(() => null)) as { project?: Record<string, unknown>; model?: string | null; published?: boolean; sort?: number } | null
      if (!body?.project || typeof body.project !== 'object') return bad('project data missing')
      const data = JSON.stringify({ ...body.project, slug: undefined })
      if (data.length > 1_500_000) return bad('project data too large (cover image?)')
      if (typeof body.model === 'string' && body.model.length > 1_900_000) return bad('3D model too large')
      const old = await env.DB.prepare('SELECT model FROM projects WHERE slug = ?').bind(apm[1]).first<{ model: string | null }>()
      const model = body.model === undefined ? (old?.model ?? null) : body.model
      if (body.published && !model) return bad('add a 3D model before publishing')
      await env.DB.prepare(
        `INSERT INTO projects (slug, data, model, published, sort, updated_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (slug) DO UPDATE SET data = excluded.data, model = excluded.model, published = excluded.published, sort = excluded.sort, updated_at = excluded.updated_at`,
      )
        .bind(apm[1], data, model, body.published ? 1 : 0, Math.round(Number(body.sort) || 0), new Date().toISOString())
        .run()
      return json({ ok: true })
    }
    if (apm && method === 'DELETE') {
      if (apm[1] === 'sample') return bad('the built-in project cannot be deleted')
      await env.DB.prepare('DELETE FROM projects WHERE slug = ?').bind(apm[1]).run()
      await env.DB.prepare('DELETE FROM units WHERE building LIKE ?').bind(`${apm[1]}:%`).run()
      return json({ ok: true })
    }

    if (path === '/api/admin/units' && method === 'GET') return json({ units: await listUnits(env.DB) })
    if (path === '/api/admin/units' && method === 'PUT') {
      const body = (await req.json().catch(() => ({}))) as { items?: { b: string; u: string; status?: string | null; pricePerM2?: number | null; price?: number | null; note?: string | null }[] }
      const items = (body.items ?? []).slice(0, 5000)
      const now = new Date().toISOString()
      const stmts: D1PreparedStatement[] = []
      for (const it of items) {
        if (!it.b || !it.u) continue
        const status = it.status && UNIT_STATUSES.includes(it.status as (typeof UNIT_STATUSES)[number]) ? it.status : null
        const ppm = typeof it.pricePerM2 === 'number' && it.pricePerM2 > 0 ? Math.round(it.pricePerM2) : null
        const price = typeof it.price === 'number' && it.price > 0 ? Math.round(it.price) : null
        stmts.push(
          env.DB.prepare(
            `INSERT INTO units (building, unit, status, price_per_m2, price, note, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT (building, unit) DO UPDATE SET status = excluded.status, price_per_m2 = excluded.price_per_m2,
             price = excluded.price, note = excluded.note, updated_at = excluded.updated_at`,
          ).bind(String(it.b).slice(0, 60), String(it.u).slice(0, 20), status, ppm, price, it.note ? String(it.note).slice(0, 500) : null, now),
        )
      }
      for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100))
      return json({ ok: true, saved: stmts.length })
    }
  }

  return bad('not found', 404)
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url)
    if (url.pathname.startsWith('/api/')) {
      try {
        return await api(req, env, ctx, url)
      } catch (e) {
        console.error(e)
        return bad('server error', 500)
      }
    }
    return env.ASSETS.fetch(req)
  },
} satisfies ExportedHandler<Env>
