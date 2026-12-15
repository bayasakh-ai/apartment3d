import { STATUS_COLOR, formatMNT, getBuilding, MULTI } from '../../data/building'
import { useName, useT } from '../../i18n'
import { unitLink, VIEWER } from '../../route'
import { useStore } from '../../store'
import { PlanSvg } from '../../ui/PlanSvg'
import { SiteFooter } from '../Footer'
import { IconArrow, IconHeart } from '../icons'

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
      <section className="block page-head">
        <p className="eyebrow">{t('navSaved')}</p>
        <h1>{t('savedTitle')}</h1>
        <p className="lead">{t('savedHint')}</p>
      </section>
      {items.length === 0 ? (
        <section className="block">
          <div className="empty-card">
            <span className="empty-ico">
              <IconHeart size={28} />
            </span>
            <p>{t('savedEmpty')}</p>
            <a className="btn primary" href={VIEWER}>
              {t('open3d')} <IconArrow size={18} />
            </a>
          </div>
        </section>
      ) : (
        <section className="block">
          <div className="saved-grid">
            {items.map(({ b, u }) => (
              <article key={`${b.id}:${u.id}`} className="saved-card">
                <div className="saved-plan">
                  <PlanSvg b={b} highlight={u} lang={lang} />
                  <button className="round-btn heart on" onClick={() => toggle(b.id, u.id)} aria-label={t('unsaveUnit')} title={t('unsaveUnit')}>
                    <IconHeart size={18} />
                  </button>
                </div>
                <div className="saved-body">
                  <div className="saved-title">
                    <h3>
                      {MULTI ? `${t('buildingN', { n: b.label })} · ` : ''}
                      {t('unitN', { n: u.id })}
                    </h3>
                    <span className="badge" style={{ background: STATUS_COLOR[u.status] }}>
                      {t(u.status)}
                    </span>
                  </div>
                  <p className="muted">
                    {t('rooms', { n: u.roomCount })} · {nm(u.name)} · {t('floorLower', { n: u.floor })} · {u.area} м²
                  </p>
                  <div className="saved-foot">
                    <b className="price">{formatMNT(u.price)}</b>
                    <a className="btn soft sm" href={unitLink('', b.id, u.id)}>
                      {t('view3d')} <IconArrow size={16} />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <SiteFooter />
    </div>
  )
}
