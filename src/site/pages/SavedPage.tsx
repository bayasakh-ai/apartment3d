import { formatMNT, getBuilding, MULTI } from '../../data/building'
import { useName, useT } from '../../i18n'
import { unitLink, VIEWER } from '../../route'
import { useStore } from '../../store'
import { PlanSvg } from '../../ui/PlanSvg'
import { ShowroomFooter } from '../Footer'
import { IconHeart } from '../icons'

/** Apartments the visitor saved with ♥ (kept in this browser only). */
export function SavedPage() {
  const t = useT()
  const nm = useName()
  const lang = useStore((s) => s.lang)
  const saved = useStore((s) => s.saved)
  const toggle = useStore((s) => s.toggleSaved)
  useStore((s) => s.dataVersion)
  const items = saved
    .map((k) => {
      const [bid, uid] = k.split(':')
      const b = getBuilding(bid)
      const u = b?.findUnit(uid)
      return b && u && b.id === bid ? { b, u } : null
    })
    .filter((x) => x !== null)

  return (
    <div className="page">
      <section className="sec first tight">
        <div className="container">
          <h1>{t('savedTitle')}</h1>
          <p className="lead">{t('savedHint')}</p>
        </div>
      </section>
      {items.length === 0 ? (
        <section className="sec">
          <div className="container">
            <div className="empty">
              <p className="statement">{t('savedEmpty')}</p>
              <a className="btn primary" href={VIEWER}>
                {t('open3d')}
              </a>
            </div>
          </div>
        </section>
      ) : (
        <section className="sec">
          <div className="container saved-grid">
            {items.map(({ b, u }) => (
              <article key={`${b.id}:${u.id}`} className="saved-card">
                <div className="saved-plan">
                  <PlanSvg b={b} highlight={u} lang={lang} />
                  <button type="button" className="icon-btn heart on" onClick={() => toggle(b.id, u.id)} aria-label={t('unsaveUnit')} title={t('unsaveUnit')}>
                    <IconHeart size={18} />
                  </button>
                </div>
                <div className="saved-body">
                  <div className="saved-title">
                    <h3>
                      {MULTI ? `${t('buildingN', { n: b.label })} · ` : ''}
                      {t('unitN', { n: u.id })}
                    </h3>
                    <span className={`status ${u.status}`}>{t(u.status)}</span>
                  </div>
                  <ul className="meta">
                    <li>{t('rooms', { n: u.roomCount })}</li>
                    <li>{nm(u.name)}</li>
                    <li>{t('floorLower', { n: u.floor })}</li>
                    <li>{u.area} м²</li>
                  </ul>
                  <div className="saved-foot">
                    <b className="price">{formatMNT(u.price)}</b>
                    <a className="btn sm" href={unitLink('', b.id, u.id)}>
                      {t('view3d')}
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <ShowroomFooter />
    </div>
  )
}
