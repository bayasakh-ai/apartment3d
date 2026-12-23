import { useMemo, useState } from 'react'
import { DEFAULT_PROJECT, LOAN_PRESETS } from '../content/site'
import { formatMNT } from '../data/building'
import { useT } from '../i18n'
import { useStore } from '../store'

/** Monthly payment of an annuity loan. */
export function monthlyPayment(loan: number, ratePerYear: number, years: number) {
  const n = Math.round(years * 12)
  const r = ratePerYear / 100 / 12
  if (loan <= 0 || n <= 0) return 0
  if (r === 0) return loan / n
  return (loan * r) / (1 - Math.pow(1 + r, -n))
}

const full = (v: number) => `${Math.round(v).toLocaleString('en-US').replace(/,/g, ' ')} ₮`

/** Loan calculator for one price. `compact` hides the price field (the apartment's price is fixed). */
export function Mortgage({ price: fixedPrice, compact, initialPrice }: { price?: number; compact?: boolean; initialPrice?: number }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const presets = DEFAULT_PROJECT.loans?.length ? DEFAULT_PROJECT.loans : LOAN_PRESETS
  const [pi, setPi] = useState(0)
  const p = presets[pi]
  const [down, setDown] = useState(p.minDown)
  const [years, setYears] = useState(p.maxYears)
  const [rate, setRate] = useState(p.rate)
  const [priceIn, setPriceIn] = useState(fixedPrice ?? (initialPrice ? Math.round(initialPrice / 1e6) * 1e6 : 200_000_000))
  const price = fixedPrice ?? priceIn

  const pick = (i: number) => {
    const q = presets[i]
    setPi(i)
    setRate(q.rate)
    setDown((d) => Math.max(d, q.minDown))
    setYears((y) => Math.min(y, q.maxYears))
  }
  const r = useMemo(() => {
    const loan = Math.max(0, price * (1 - down / 100))
    const m = monthlyPayment(loan, rate, years)
    return { loan, m, total: m * years * 12, interest: m * years * 12 - loan }
  }, [price, down, rate, years])
  const over = p.maxLoan && r.loan > p.maxLoan

  return (
    <div className={`mortgage${compact ? ' compact' : ''}`}>
      <div className="mg-presets">
        {presets.map((q, i) => (
          <button key={i} className={i === pi ? 'chip on' : 'chip'} onClick={() => pick(i)}>
            {q.name[lang]} · {q.rate}%
          </button>
        ))}
      </div>
      {!fixedPrice && (
        <label className="mg-field">
          <span>{t('mgPrice')}</span>
          <input type="text" inputMode="numeric" value={full(priceIn)} onChange={(e) => setPriceIn(Number(e.target.value.replace(/\D/g, '').slice(0, 11)))} />
        </label>
      )}
      <label className="mg-field">
        <span>
          {t('mgDown')} <b>{down}%</b> <small>{formatMNT((price * down) / 100)}</small>
        </span>
        <input type="range" min={p.minDown} max={90} step={5} value={down} onChange={(e) => setDown(Number(e.target.value))} />
      </label>
      <label className="mg-field">
        <span>
          {t('mgTerm')} <b>{t('mgYears', { n: years })}</b>
        </span>
        <input type="range" min={5} max={p.maxYears} step={1} value={years} onChange={(e) => setYears(Number(e.target.value))} />
      </label>
      <label className="mg-field row2">
        <span>{t('mgRate')}</span>
        <input type="number" min={0} max={40} step={0.1} value={rate} onChange={(e) => setRate(Math.max(0, Number(e.target.value)))} />
      </label>
      <div className="mg-result">
        <span>{t('mgMonthly')}</span>
        <b>{full(r.m)}</b>
        <small>
          {t('mgLoan')}: {formatMNT(r.loan)} · {t('mgInterest')}: {formatMNT(r.interest)}
        </small>
      </div>
      {over ? <p className="mg-warn">{t('mgOverLimit', { n: formatMNT(p.maxLoan!) })}</p> : null}
      <p className="mg-note">
        {p.note ? `${p.note[lang]} ` : ''}
        {t('mgDisclaimer')}
      </p>
    </div>
  )
}
