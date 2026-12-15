import { useState } from 'react'
import { SCOPE } from '../data/building'
import { sendLead } from '../data/live'
import { useT } from '../i18n'

/** General contact form; requests land in the admin page like viewing requests. */
export function ContactForm({ topic, withCompany, dark }: { topic: 'developer' | 'project' | 'general'; withCompany?: boolean; dark?: boolean }) {
  const t = useT()
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'invalid' | 'rate' | 'offline'>('idle')
  if (state === 'sent') return <p className={dark ? 'sent-note on-dark' : 'ok big'}>{t('thanksContact')}</p>
  const err = state === 'invalid' ? t('errInvalid') : state === 'rate' ? t('errRate') : state === 'offline' ? t('errOffline') : null
  return (
    <form
      className={dark ? 'cform on-dark' : 'cform'}
      onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        setState('sending')
        const company = String(f.get('company') ?? '').trim()
        const message = String(f.get('message') ?? '').trim()
        const res = await sendLead({
          name: String(f.get('name') ?? ''),
          phone: String(f.get('phone') ?? ''),
          message: company ? `[${company}] ${message}` : message,
          website: String(f.get('website') ?? ''),
          topic,
          // admin-added projects: tell the team which project the question is about
          building: topic === 'project' && SCOPE ? SCOPE : undefined,
        })
        setState(res ?? 'sent')
      }}
    >
      <div className="cform-row">
        <input name="name" required maxLength={80} placeholder={t('name')} autoComplete="name" />
        <input name="phone" required maxLength={30} placeholder={t('phone')} inputMode="tel" autoComplete="tel" pattern="[+0-9][0-9 \-]{5,}" />
      </div>
      {withCompany && <input name="company" maxLength={80} placeholder={t('company')} autoComplete="organization" />}
      <textarea name="message" maxLength={600} rows={3} placeholder={t('yourMessage')} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {err && <p className="err">{err}</p>}
      <button className="btn primary" type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? t('sending') : t('sendRequest')}
      </button>
    </form>
  )
}
