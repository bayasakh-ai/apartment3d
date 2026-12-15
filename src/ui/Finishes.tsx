import { useT, type Key } from '../i18n'
import { FLOORS, FLOOR_SWATCH, WALLS, WALL_SWATCH } from '../scene/finishes'
import { useStore } from '../store'

/** Floor and wall finish picker for the opened apartment. */
export function Finishes({ open = false }: { open?: boolean }) {
  const t = useT()
  const floorStyle = useStore((s) => s.floorStyle)
  const wallStyle = useStore((s) => s.wallStyle)
  const setFinish = useStore((s) => s.setFinish)
  return (
    <details className="mg-box fin-box" open={open}>
      <summary>{t('finishes')}</summary>
      <p className="mg-note">{t('finishesHint')}</p>
      <div className="fin-group">
        <span>
          {t('floorLabel')}: <b>{t(`f_${floorStyle}` as Key)}</b>
        </span>
        <div className="fin-swatches">
          {FLOORS.map((f) => (
            <button key={f} className={f === floorStyle ? 'on' : ''} style={{ background: FLOOR_SWATCH[f] }} title={t(`f_${f}` as Key)} aria-label={t(`f_${f}` as Key)} onClick={() => setFinish({ floorStyle: f })} />
          ))}
        </div>
      </div>
      <div className="fin-group">
        <span>
          {t('wallLabel')}: <b>{t(`w_${wallStyle}` as Key)}</b>
        </span>
        <div className="fin-swatches">
          {WALLS.map((w) => (
            <button key={w} className={w === wallStyle ? 'on' : ''} style={{ background: WALL_SWATCH[w] }} title={t(`w_${w}` as Key)} aria-label={t(`w_${w}` as Key)} onClick={() => setFinish({ wallStyle: w })} />
          ))}
        </div>
      </div>
    </details>
  )
}
