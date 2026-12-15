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
  floorWord: { mn: 'Давхар', en: 'Floor' },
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
  serviceBuilding: { mn: 'Үйлчилгээний төв', en: 'Service building' },
  daycareBuilding: { mn: 'Өдөр өнжүүлэх төв', en: 'Daycare centre' },
  daycareInfo: { mn: 'Хотхоны хүүхдүүдэд зориулсан өдөр өнжүүлэх төв: 3 бүлгийн өрөө, гал тогоо, эмчийн өрөө, ариун цэврийн өрөөнүүд.', en: 'A daycare for the residents’ children: 3 group rooms, a kitchen, a medical room and toilets.' },
  leaseUnitN: { mn: 'Түрээсийн талбай {n}', en: 'Rental unit {n}' },
  forLease: { mn: 'Түрээслэх боломжтой', en: 'For lease' },
  leased: { mn: 'Түрээслэгдсэн', en: 'Leased' },
  nForLease: { mn: '{n} түрээсийн талбай сул', en: '{n} units for lease' },
  rentNegotiable: { mn: 'Тохиролцоно', en: 'On request' },
  monthlyRent: { mn: 'Түрээсийн үнэ', en: 'Rent' },
  leaseEnquiry: { mn: 'Түрээсийн хүсэлт илгээх', en: 'Send a lease enquiry' },
  leaseHint: { mn: 'Дэлгүүр, оффис, үйлчилгээнд тохиромжтой. Хотхоны оршин суугчид болон гудамжнаас орох хаалгатай.', en: 'Suits a shop, office or service. Doors to the courtyard and the street.' },
  roomsIn: { mn: 'Өрөөнүүд', en: 'Rooms' },
  chooseBuilding: { mn: 'Байр сонгох', en: 'Choose a building' },
  complexTitle: { mn: 'Хотхон', en: 'Complex' },
  unitsCount: { mn: '{n} айл', en: '{n} apartments' },
  courtyard: { mn: 'Хүүхдийн тоглоомын талбай, ногоон байгууламж (удахгүй)', en: 'Courtyard: playground and landscaping (coming soon)' },
  navHome: { mn: 'Нүүр', en: 'Home' },
  navProject: { mn: 'Төсөл', en: 'Project' },
  nav3d: { mn: '3D', en: '3D' },
  navContact: { mn: 'Холбоо', en: 'Contact' },
  navSettings: { mn: 'Тохиргоо', en: 'Settings' },
  navAbout: { mn: 'Бидний тухай', en: 'About us' },
  navSaved: { mn: 'Хадгалсан', en: 'Saved' },
  nav3dTour: { mn: '3D аялал', en: '3D tour' },
  navMenu: { mn: 'Цэс', en: 'Menu' },
  savedTitle: { mn: 'Хадгалсан байрнууд', en: 'Saved apartments' },
  savedEmpty: { mn: 'Одоогоор хадгалсан байр алга.', en: 'No saved apartments yet.' },
  savedHint: { mn: '3D дотор таалагдсан байрныхаа ♥ товчийг дарж хадгална. Энэ төхөөрөмж дээр хадгалагдана.', en: 'Tap ♥ on an apartment in the 3D view to save it. Saved on this device.' },
  saveUnit: { mn: 'Хадгалах', en: 'Save' },
  unsaveUnit: { mn: 'Хадгалснаас хасах', en: 'Remove from saved' },
  theme: { mn: 'Өнгө', en: 'Appearance' },
  themeLight: { mn: 'Цайвар', en: 'Light' },
  themeDark: { mn: 'Бараан', en: 'Dark' },
  realMapSetting: { mn: 'Бодит газрын зураг', en: 'Real map ground' },
  realMapHint: { mn: 'Хотхоны байршлын хиймэл дагуулын зураг', en: 'Satellite photo of the real location' },
  darkMode: { mn: 'Бараан горим', en: 'Dark mode' },
  bookTour: { mn: 'Үзлэгт бүртгүүлэх', en: 'Book a tour' },
  listProject: { mn: 'Төслөө нэмүүлэх', en: 'List your project' },
  view3d: { mn: '3D-ээр нээх', en: 'Open in 3D' },
  settingsTitle: { mn: 'Тохиргоо', en: 'Settings' },
  language: { mn: 'Хэл', en: 'Language' },
  quality: { mn: '3D чанар', en: '3D quality' },
  qAuto: { mn: 'Автомат', en: 'Auto' },
  qHigh: { mn: 'Өндөр', en: 'High' },
  qLow: { mn: 'Хэмнэлттэй', en: 'Battery saver' },
  qualityHint: { mn: 'Хуучин утсанд «Хэмнэлттэй»-г сонговол илүү жигд ажиллана.', en: 'On older phones, "Battery saver" runs smoother.' },
  shadowsSetting: { mn: 'Сүүдэр', en: 'Shadows' },
  motionSetting: { mn: 'Камерын зөөлөн хөдөлгөөн', en: 'Smooth camera moves' },
  priceSetting: { mn: 'Үнийн харагдац', en: 'Price display' },
  priceShort: { mn: '249.6 сая ₮', en: '249.6 сая ₮' },
  priceFull: { mn: '249,600,000 ₮', en: '249,600,000 ₮' },
  close: { mn: 'Хаах', en: 'Close' },
  staffLogin: { mn: 'Ажилтан нэвтрэх', en: 'Staff login' },
  rights: { mn: 'Бүх эрх хуулиар хамгаалагдсан.', en: 'All rights reserved.' },
  placeholderNote: { mn: 'Жишээ мэдээлэл', en: 'Sample content' },
  open3d: { mn: '3D-ээр үзэх', en: 'Explore in 3D' },
  contactUs: { mn: 'Холбоо барих', en: 'Contact us' },
  company: { mn: 'Компанийн нэр', en: 'Company' },
  yourMessage: { mn: 'Мессеж', en: 'Message' },
  sendRequest: { mn: 'Илгээх', en: 'Send' },
  thanksContact: { mn: 'Баярлалаа! Бид удахгүй тантай холбогдоно.', en: 'Thank you! We will get back to you soon.' },
  callUs: { mn: 'Утас', en: 'Phone' },
  email: { mn: 'И-мэйл', en: 'Email' },
  address: { mn: 'Хаяг', en: 'Address' },
  hours: { mn: 'Цагийн хуваарь', en: 'Opening hours' },
  showMap: { mn: 'Газрын зураг дээр харах', en: 'Show on map' },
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
  [/^living \+ kitchen/i, 'Зочны өрөө, гал тогоо'],
  [/^entrance hall/i, 'Үүдний өрөө'],
  [/^teachers.{0,2}\s*room/i, 'Багш нарын өрөө'],
  [/^medical room/i, 'Эмчийн өрөө'],
  [/^children.s toilets/i, 'Хүүхдийн ариун цэврийн өрөө'],
  [/^toilet/i, 'Ариун цэврийн өрөө'],
  [/^group room/i, 'Бүлгийн өрөө'],
  [/^storage/i, 'Агуулах'],
  [/^rental unit/i, 'Түрээсийн талбай'],
  [/^vestibule/i, 'Тамбур'],
  [/^lobby/i, 'Үүдний танхим'],
  [/^stair hall/i, 'Шатны хонгил'],
  [/^dressing room/i, 'Хувцасны өрөө'],
  [/^balcony/i, 'Тагт'],
  [/^living room/i, 'Зочны өрөө'],
  [/^bedroom/i, 'Унтлагын өрөө'],
  [/^kitchen/i, 'Гал тогоо'],
  [/^bathroom/i, 'Ариун цэврийн өрөө'],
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
