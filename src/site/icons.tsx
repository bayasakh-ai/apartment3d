// Small line icons (24×24, stroke = currentColor).
const P = (d: string) => (props: { size?: number }) => (
  <svg width={props.size ?? 22} height={props.size ?? 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d.split('|').map((x, i) => (
      <path key={i} d={x} />
    ))}
  </svg>
)
export const IconHome = P('M3 10.5 12 3l9 7.5|M5 9.5V20h14V9.5|M10 20v-6h4v6')
export const IconBuilding = P('M4 21V5l8-3v19|M12 21V8l8 3v10|M2 21h20|M7 8h2|M7 12h2|M7 16h2|M15 13h2|M15 17h2')
export const IconCube = P('M12 2 3 7v10l9 5 9-5V7z|M3 7l9 5 9-5|M12 12v10')
export const IconChat = P('M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z|M8 11h8|M8 14.5h5')
export const IconGear = P('M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z|M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z')
export const IconPhone = P('M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z')
export const IconMail = P('M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z|m22 6-10 7L2 6')
export const IconPin = P('M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z|M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z')
export const IconClock = P('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z|M12 6v6l4 2')
export const IconArrow = P('M5 12h14|m12 5 7 7-7 7')
export const IconClose = P('M18 6 6 18|M6 6l12 12')
export const IconHeart = P('M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z')
export const IconMenu = P('M4 7h16|M4 12h16|M4 17h10')
export const IconMoon = P('M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z')
export const IconUsers = P('M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2|M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z|M23 21v-2a4 4 0 0 0-3-3.9|M16 3.1a4 4 0 0 1 0 7.8')
export const IconGlobe = P('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z|M2 12h20|M12 2a15 15 0 0 1 0 20|M12 2a15 15 0 0 0 0 20')
export const IconPano = P('M2 8c3-1.3 6.3-2 10-2s7 .7 10 2v8c-3-1.3-6.3-2-10-2s-7 .7-10 2z|M12 6v8')
export const IconTree = P('M12 22v-8|M12 3a5 5 0 0 0-4.6 7A4 4 0 0 0 8 17.5h8a4 4 0 0 0 .6-7.5A5 5 0 0 0 12 3z')
export const IconCheck = P('M20 6 9 17l-5-5')
export const IconEye = P('M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z')
export const IconEyeOff = P('M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.6 3.6|M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6|M9.9 9.9a3 3 0 0 0 4.2 4.2|M3 3l18 18')
export const IconInfo = P('M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z|M12 16v-4|M12 8h.01')

export function SocialIcon({ name }: { name: string }) {
  const d: Record<string, string> = {
    facebook: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z',
    instagram: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z|M16 11.4A4 4 0 1 1 12.6 8a4 4 0 0 1 3.4 3.4z|M17.5 6.5h.01',
    youtube: 'M22.5 6.4a2.8 2.8 0 0 0-2-2C18.9 4 12 4 12 4s-6.9 0-8.5.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1 12a29 29 0 0 0 .5 5.6 2.8 2.8 0 0 0 2 2c1.6.4 8.5.4 8.5.4s6.9 0 8.5-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 23 12a29 29 0 0 0-.5-5.6z|m9.8 15.5 5.7-3.5-5.7-3.5z',
    telegram: 'm22 2-7 20-4-9-9-4z|M22 2 11 13',
    tiktok: 'M9 12a4 4 0 1 0 4 4V2a5 5 0 0 0 5 5',
  }
  const I = P(d[name] ?? d.telegram)
  return <I size={18} />
}
