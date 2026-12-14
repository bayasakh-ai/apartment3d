import { useStore } from './store'

export type Lang = 'mn' | 'en'

const D = {
  chooseFloor: { mn: 'Давхар сонгох', en: 'Choose a floor' },
  floorN: { mn: '{n} давхар', en: 'Floor {n}' },
  nAvailable: { mn: '{n} сул', en: '{n} available' },
  noneAvailable: { mn: 'Сул байр алга', en: 'none available' },
  all: { mn: 'Бүгд', en: 'All' },
  rooms: { mn: '{n} өрөө', en: '{n}-room' },
  unitN: { mn: '{n} тоот', en: 'Unit {n}' },
  area: { mn: 'Талбай', en: 'Area' },
  price: { mn: 'Үнэ', en: 'Price' },
  perM2: { mn: '1 м² үнэ', en: 'Per м²' },
  roomsTap: { mn: 'Өрөөнүүд · дарж дотор нь орно', en: 'Rooms · tap to step inside' },
  bookViewing: { mn: 'Үзлэгт бүртгүүлэх', en: 'Book a viewing' },
  name: { mn: 'Нэр', en: 'Name' },
  phone: { mn: 'Утасны дугаар', en: 'Phone' },
  send: { mn: 'Илгээх', en: 'Send request' },
  sent: { mn: 'Баярлалаа! {n} тоотын хүсэлтийг хүлээн авлаа. Борлуулалтын ажилтан удахгүй холбогдоно.', en: 'Thank you! Your request for unit {n} was received. The sales team will call you soon.' },
  messageOpt: { mn: 'Тайлбар, тохиромжтой цаг (заавал биш)', en: 'Message or a good time to call (optional)' },
  sending: { mn: 'Илгээж байна…', en: 'Sending…' },
  errInvalid: { mn: 'Нэр болон утасны дугаараа шалгана уу.', en: 'Please check your name and phone number.' },
  errRate: { mn: 'Хэт олон хүсэлт илгээлээ. Түр хүлээгээд дахин оролдоно уу.', en: 'Too many requests. Please wait a few minutes and try again.' },
  errOffline: { mn: 'Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.', en: 'Could not send. Check your connection and try again.' },
  soldOut: { mn: 'Энэ байр зарагдсан.', en: 'This unit is sold.' },
  lookAround: {
    mn: 'Чирж эргэн тойрноо харна уу. Цаг, улирлыг сольж нарны гэрлийг харна уу.',
    en: 'Drag to look around. Change the time and season to see the sunlight.',
  },
  building: { mn: 'Барилга', en: 'Building' },
  sample: { mn: 'Жишээ', en: 'Sample' },
  myImport: { mn: 'Миний оруулсан', en: 'My import' },
  importPlan: { mn: 'Зураг оруулах →', en: 'Import a floor plan →' },
  floorLower: { mn: '{n} давхар', en: 'floor {n}' },
  available: { mn: 'Боломжтой', en: 'Available' },
  reserved: { mn: 'Захиалагдсан', en: 'Reserved' },
  sold: { mn: 'Зарагдсан', en: 'Sold' },
  today: { mn: 'Өнөөдөр', en: 'Today' },
  winter: { mn: 'Өвөл', en: 'Winter' },
  spring: { mn: 'Хавар', en: 'Spring' },
  summer: { mn: 'Зун', en: 'Summer' },
  autumn: { mn: 'Намар', en: 'Autumn' },
  sunTimes: { mn: 'Нар мандах {r} · жаргах {s}', en: 'Sunrise {r} · sunset {s}' },
  back: { mn: 'Буцах', en: 'Back' },
  timeOfDay: { mn: 'Өдрийн цаг', en: 'Time of day' },
  facade: { mn: 'Гадна өнгөлгөө', en: 'Facade' },
  glass: { mn: 'Шил', en: 'Glass' },
  metal: { mn: 'Металл', en: 'Metal' },
  brick: { mn: 'Тоосго', en: 'Brick' },
  concrete: { mn: 'Бетон', en: 'Concrete' },
  balconies: { mn: 'Тагт', en: 'Balconies' },
  qrLink: { mn: 'Брошюрт QR код →', en: 'QR codes for brochures →' },
  floorsN: { mn: '{n} давхар', en: '{n} floors' },
  buildingN: { mn: '{n}-р байр', en: 'Building {n}' },
  chooseBuilding: { mn: 'Байр сонгох', en: 'Choose a building' },
  complexTitle: { mn: 'Хотхон', en: 'Complex' },
  unitsCount: { mn: '{n} айл', en: '{n} apartments' },
  courtyard: { mn: 'Хүүхдийн тоглоомын талбай, ногоон байгууламж (удахгүй)', en: 'Courtyard: playground and landscaping (coming soon)' },
  loading: { mn: '3D загварыг ачаалж байна…', en: 'Loading the 3D model…' },
} as const

export type Key = keyof typeof D

export function translate(lang: Lang, key: Key, vars: Record<string, string | number> = {}) {
  let s: string = D[key][lang]
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v))
  return s
}

export function useT() {
  const lang = useStore((s) => s.lang)
  return (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars)
}

// Room and apartment names come from plans in English; show them in Mongolian when they are standard names.
const ROOM_MN: [RegExp, string][] = [
  [/^living \+ kitchen/i, 'Зочны өрөө + гал тогоо'],
  [/^living room/i, 'Зочны өрөө'],
  [/^bedroom/i, 'Унтлагын өрөө'],
  [/^kitchen/i, 'Гал тогоо'],
  [/^bathroom/i, 'Угаалгын өрөө'],
  [/^hall/i, 'Үүдний хэсэг'],
  [/^corridor/i, 'Коридор'],
  [/^room/i, 'Өрөө'],
  [/^apartment/i, 'Орон сууц'],
  [/^type/i, 'Төрөл'],
]
export function localName(name: string, lang: Lang) {
  if (lang === 'en') return name
  for (const [re, mn] of ROOM_MN) {
    const m = name.match(re)
    if (m) return mn + name.slice(m[0].length)
  }
  return name
}
export function useName() {
  const lang = useStore((s) => s.lang)
  return (name: string) => localName(name, lang)
}
