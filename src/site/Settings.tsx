import { useT } from '../i18n'
import { useStore, type Settings } from '../store'
import { IconClose } from './icons'

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="switch">
      <span>{label}</span>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <i />
    </label>
  )
}

/** Settings sheet: slides up on phones, a floating card on desktop. */
export function SettingsSheet() {
  const t = useT()
  const open = useStore((s) => s.settingsOpen)
  const setOpen = useStore((s) => s.setSettingsOpen)
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  const settings = useStore((s) => s.settings)
  const set = useStore((s) => s.setSettings)
  if (!open) return null
  return (
    <div className="sheet-backdrop" onClick={() => setOpen(false)}>
      <section className="sheet" role="dialog" aria-label={t('settingsTitle')} onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{t('settingsTitle')}</h2>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label={t('close')}>
            <IconClose />
          </button>
        </header>
        <div className="sheet-row">
          <span>{t('language')}</span>
          <Segmented
            value={lang}
            options={[
              { v: 'mn', label: 'Монгол' },
              { v: 'en', label: 'English' },
            ]}
            onChange={setLang}
          />
        </div>
        <div className="sheet-row">
          <span>{t('theme')}</span>
          <Segmented<Settings['theme']>
            value={settings.theme}
            options={[
              { v: 'light', label: t('themeLight') },
              { v: 'dark', label: t('themeDark') },
            ]}
            onChange={(theme) => set({ theme })}
          />
        </div>
        <div className="sheet-row col">
          <span>{t('quality')}</span>
          <Segmented<Settings['quality']>
            value={settings.quality}
            options={[
              { v: 'auto', label: t('qAuto') },
              { v: 'high', label: t('qHigh') },
              { v: 'low', label: t('qLow') },
            ]}
            onChange={(quality) => set({ quality })}
          />
          <small>{t('qualityHint')}</small>
        </div>
        <Toggle label={t('shadowsSetting')} on={settings.shadows} onChange={(shadows) => set({ shadows })} />
        <Toggle label={t('realMapSetting')} on={settings.realMap} onChange={(realMap) => set({ realMap })} />
        <Toggle label={t('motionSetting')} on={settings.motion} onChange={(motion) => set({ motion })} />
        <div className="sheet-row col">
          <span>{t('priceSetting')}</span>
          <Segmented<Settings['priceFormat']>
            value={settings.priceFormat}
            options={[
              { v: 'short', label: t('priceShort') },
              { v: 'full', label: t('priceFull') },
            ]}
            onChange={(priceFormat) => set({ priceFormat })}
          />
        </div>
      </section>
    </div>
  )
}
