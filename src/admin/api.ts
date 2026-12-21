import type { Project } from '../content/site'
// Admin API client. The token is kept in this browser only and expires after 12 hours.
const KEY = 'apt3d-admin-token'

export function getToken(): string | null {
  try {
    const t = localStorage.getItem(KEY)
    if (!t) return null
    if (Number(t.split('.')[0]) < Date.now()) {
      localStorage.removeItem(KEY)
      return null
    }
    return t
  } catch {
    return null
  }
}
export function logout() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken()
  const r = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) },
  })
  const isJson = (r.headers.get('content-type') ?? '').includes('json')
  const body = isJson ? await r.json() : null
  if (!r.ok || !isJson) throw new ApiError(r.status, (body as { error?: string } | null)?.error ?? `HTTP ${r.status}`)
  return body as T
}

export async function login(password: string) {
  const { token } = await call<{ token: string }>('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) })
  try {
    localStorage.setItem(KEY, token)
  } catch {
    /* ignore */
  }
}

export type Lead = {
  id: number
  created_at: string
  name: string
  phone: string
  building: string | null
  unit: string | null
  message: string | null
  status: LeadStatus
  note: string | null
  page: string | null
  topic: 'unit' | 'lease' | 'project' | 'developer' | 'general' | null
}
export const LEAD_STATUSES = ['new', 'contacted', 'viewing', 'won', 'lost'] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const getLeads = () => call<{ leads: Lead[] }>('/api/admin/leads').then((r) => r.leads)
export const patchLead = (id: number, patch: { status?: LeadStatus; note?: string }) => call(`/api/admin/leads/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const deleteLead = (id: number) => call(`/api/admin/leads/${id}`, { method: 'DELETE' })

export type UnitRow = { b: string; u: string; status: 'available' | 'reserved' | 'sold' | null; pricePerM2: number | null; price: number | null; note: string | null }
export const getUnits = () => call<{ units: UnitRow[] }>('/api/admin/units').then((r) => r.units)
export const putUnits = (items: UnitRow[]) => call<{ saved: number }>('/api/admin/units', { method: 'PUT', body: JSON.stringify({ items }) })

export type Health = { ok: boolean; db: boolean; admin: boolean; telegram: boolean }
export const getHealth = () => call<Health>('/api/health')

// ---- projects (added from admin) ----
export type ProjectRow = { project: Project; published: boolean; sort: number; updatedAt: string; modelSize: number }
export const getProjects = () => call<{ projects: ProjectRow[] }>('/api/admin/projects').then((r) => r.projects)
export const getProject = (slug: string) => call<{ project: Project; model: string | null; published: boolean }>(`/api/projects/${slug}`)
/** model: undefined = keep the stored one, null = remove, string = packed new model */
export const putProject = (slug: string, body: { project: Project; model?: string | null; published: boolean; sort?: number }) =>
  call(`/api/admin/projects/${slug}`, { method: 'PUT', body: JSON.stringify(body) })
export const deleteProject = (slug: string) => call(`/api/admin/projects/${slug}`, { method: 'DELETE' })

// ---- online reservations (test version) ----
export type Reservation = {
  id: number
  ref: string
  created_at: string
  project: string
  building: string
  unit: string
  price: number | null
  name: string
  phone: string
  email: string | null
  abroad: number
  country: string | null
  message: string | null
  lang: string | null
  status: 'pending' | 'confirmed' | 'cancelled'
  note: string | null
  verified: string
  contract: string
}
export const RES_STATUSES = ['pending', 'confirmed', 'cancelled'] as const
export const getReservations = () => call<{ reservations: Reservation[] }>('/api/admin/reservations').then((r) => r.reservations)
export const patchReservation = (id: number, patch: { status?: Reservation['status']; note?: string }) =>
  call(`/api/admin/reservations/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
