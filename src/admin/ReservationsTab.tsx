import { useCallback, useEffect, useState } from 'react'
import { formatMNT } from '../data/building'
import { ApiError, RES_STATUSES, getReservations, patchReservation, type Reservation } from './api'

const TX = {
  mn: {
    intro: 'Сайтаас ирсэн онлайн захиалга (туршилт). Төлбөр аваагүй, ДАН баталгаажуулалт хийгдээгүй: худалдан авагчтай утсаар ярьж баталгаажуулна. «Баталгаажсан» болгоход айл сайт дээр «Захиалсан» болно, цуцлахад буцаж сулрана.',
    none: 'Захиалга алга.',
    noServer: 'Сервертэй холбогдож чадсангүй.',
    refresh: 'Шинэчлэх',
    date: 'Огноо', ref: 'Дугаар', apt: 'Айл', who: 'Худалдан авагч', where: 'Хаана', price: 'Үнэ', status: 'Төлөв', note: 'Тэмдэглэл',
    st: { pending: 'Хүлээгдэж буй', confirmed: 'Баталгаажсан', cancelled: 'Цуцалсан' },
    inMn: 'Монголд', abroad: 'Гадаадад',
  },
  en: {
    intro: 'Online reservations from the site (test version). No payment was taken and no DAN check was done: confirm with the buyer by phone. Marking one confirmed shows the apartment as reserved on the site; cancelling frees it again.',
    none: 'No reservations.',
    noServer: 'Could not reach the server.',
    refresh: 'Refresh',
    date: 'Date', ref: 'Ref', apt: 'Apartment', who: 'Buyer', where: 'Lives', price: 'Price', status: 'Status', note: 'Note',
    st: { pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled' },
    inMn: 'Mongolia', abroad: 'Abroad',
  },
}

export function ReservationsTab({ lang, onAuthFail }: { lang: 'mn' | 'en'; onAuthFail: () => void }) {
  const tx = TX[lang]
  const [rows, setRows] = useState<Reservation[] | null>(null)
  const [err, setErr] = useState('')
  const load = useCallback(async () => {
    try {
      setRows(await getReservations())
      setErr('')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onAuthFail()
      else setErr(tx.noServer)
    }
  }, [onAuthFail, tx])
  useEffect(() => {
    void load()
  }, [load])
  const update = async (id: number, patch: { status?: Reservation['status']; note?: string }) => {
    setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...patch } : r)) ?? null)
    try {
      await patchReservation(id, patch)
    } catch {
      setErr(tx.noServer)
    }
  }
  if (!rows) return <p className="adm-muted">{err || '…'}</p>
  return (
    <section>
      <p className="adm-muted">{tx.intro}</p>
      <div className="adm-bar">
        <div className="adm-actions">
          <button onClick={() => void load()}>{tx.refresh}</button>
        </div>
      </div>
      {err && <p className="adm-err">{err}</p>}
      {rows.length === 0 ? (
        <p className="adm-muted">{tx.none}</p>
      ) : (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>{tx.date}</th>
                <th>{tx.ref}</th>
                <th>{tx.apt}</th>
                <th>{tx.who}</th>
                <th>{tx.where}</th>
                <th>{tx.price}</th>
                <th>{tx.status}</th>
                <th>{tx.note}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.status === 'pending' ? 'is-new' : ''}>
                  <td className="nowrap">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="nowrap">{r.ref}</td>
                  <td className="nowrap">
                    {r.building.replace(/^.*:/, '')} · {r.unit}
                  </td>
                  <td>
                    {r.name}
                    <br />
                    <a href={`tel:${r.phone.replace(/\s/g, '')}`}>{r.phone}</a>
                    {r.email && (
                      <>
                        <br />
                        <a href={`mailto:${r.email}`}>{r.email}</a>
                      </>
                    )}
                    {r.message && <small className="adm-muted"><br />{r.message}</small>}
                  </td>
                  <td>{r.abroad ? `${tx.abroad}: ${r.country ?? ''}` : tx.inMn}</td>
                  <td className="nowrap">{r.price ? formatMNT(r.price) : ''}</td>
                  <td>
                    <select value={r.status} onChange={(e) => void update(r.id, { status: e.target.value as Reservation['status'] })}>
                      {RES_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {tx.st[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input defaultValue={r.note ?? ''} onBlur={(e) => e.target.value !== (r.note ?? '') && void update(r.id, { note: e.target.value })} />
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
