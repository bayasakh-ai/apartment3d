// All website texts, names and contacts in one place. Every text is { mn, en }.
// These are PLACEHOLDERS: replace them with real details (company, phones, addresses) before launch.

export type L = { mn: string; en: string }
const t = (mn: string, en: string): L => ({ mn, en })

export type Contact = { phone: string; phone2?: string; email: string; address: L; hours: L; mapUrl: string }
export type Social = { name: 'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'telegram'; url: string }

export type Project = {
  slug: string
  name: L
  tagline: L
  district: L
  /** delivery / commissioning date */
  delivery: L
  status: 'selling' | 'coming'
  highlights: { icon: string; title: L; text: L }[]
  developer: { name: string; about: L; founded: number; delivered: number; apartmentsBuilt: number; contact: Contact; socials: Social[] }
  buying: { title: L; text: L }[]
  faq: { q: L; a: L }[]
  /** centre of the site on the map (for the satellite ground in 3D) */
  location?: { lat: number; lon: number }
  /** loan options shown in the mortgage calculator (defaults: LOAN_PRESETS) */
  loans?: LoanPreset[]
  /** cover picture (data URL) for projects added in admin; built-in projects use /img/site.jpg */
  cover?: string
}

/** A loan offer for the calculator: rate per year, smallest down payment, longest term, largest loan. */
export type LoanPreset = { name: L; rate: number; minDown: number; maxYears: number; maxLoan?: number; note?: L }

// Checked December 2026: the government 6% mortgage (TDB, Golomt, XacBank: 30% down, up to 30 years,
// up to MNT 150–160 million) and a typical commercial bank housing loan (~16% a year).
export const LOAN_PRESETS: LoanPreset[] = [
  {
    name: t('6%-ийн ипотек', '6% mortgage'),
    rate: 6,
    minDown: 30,
    maxYears: 30,
    maxLoan: 150_000_000,
    note: t('Засгийн газар, Монголбанкны хөтөлбөр. Дээд хэмжээ 150 сая ₮, банк бүрт өөр байж болно.', 'Government and Bank of Mongolia programme. Up to MNT 150 million; banks may differ.'),
  },
  {
    name: t('Банкны зээл', 'Bank loan'),
    rate: 16,
    minDown: 30,
    maxYears: 20,
    note: t('Арилжааны банкны орон сууцны зээлийн ойролцоо хүү.', 'Typical commercial bank housing loan rate.'),
  },
]

// ---------------- the product (your company) ----------------
export const PRODUCT = {
  name: 'Bayasakh3D',
  nameEn: 'Oron3D',
  tagline: t('Байраа баригдахаас нь өмнө 3D-ээр үзээрэй', 'See your apartment in 3D before it is built'),
  intro: t(
    'Барилгын компаниудад зориулсан интерактив 3D танилцуулга: хотхон, давхар, айл бүрийг дотроос нь үзүүлж, худалдан авагчийн хүсэлтийг шууд хүлээн авна.',
    'Interactive 3D sales tool for developers: buyers explore the complex, every floor and every apartment from the inside, and send requests directly.',
  ),
  steps: [
    { title: t('Зураг оруулна', 'Upload the plans'), text: t('Давхрын зургаа оруулахад хана, цонх, хаалга, өрөөг автоматаар таньж 3D болгоно.', 'Upload floor plans: walls, windows, doors and rooms are detected and turned into 3D automatically.') },
    { title: t('Тохируулна', 'Set it up'), text: t('Айл бүрийн үнэ, төлөв, фасадын өнгө, тагтыг админ хэсгээс тохируулна.', 'Set prices, statuses, facade colours and balconies from the admin page.') },
    { title: t('Борлуулна', 'Start selling'), text: t('Холбоосоо хуваалцаж, брошюрт QR код хэвлэж, хүсэлтүүдийг Telegram-аар шууд аваарай.', 'Share the link, print QR codes on brochures, and receive requests on Telegram instantly.') },
  ],
  features: [
    { icon: '🏙️', title: t('Хотхоны 3D зураг', '3D site view'), text: t('Бүх байр, давхар, айлыг нэг дор, сул байрыг ногооноор харуулна.', 'Every building, floor and apartment in one place, with available units in green.') },
    { icon: '☀️', title: t('Бодит нарны гэрэл', 'Real sunlight'), text: t('Улаанбаатарын нарны байрлалаар өвөл, зуны гэрэл өрөөнд хэрхэн тусахыг харуулна.', 'Shows how winter and summer sun really enters each room in Ulaanbaatar.') },
    { icon: '🚪', title: t('Өрөөнд орж үзэх', 'Step inside'), text: t('Өрөө бүрт орж, тавилгатай, цонхоор харагдах орчинтой нь үзнэ.', 'Walk into every room, furnished, with the view from the window.') },
    { icon: '📩', title: t('Хүсэлт ба админ', 'Leads and admin'), text: t('Үзлэгийн хүсэлт, айлын төлөв, үнийг нэг дороос удирдана.', 'Viewing requests, apartment statuses and prices, managed in one place.') },
    { icon: '🔳', title: t('Брошюрын QR', 'Brochure QR codes'), text: t('Айл бүрт 3D руу шууд оруулах QR код бүхий хэвлэх карт.', 'Printable cards with a QR code that opens each apartment in 3D.') },
    { icon: '📱', title: t('Утсанд тохирсон', 'Made for phones'), text: t('Ямар ч утсанд хурдан ачаалж, апп суулгах шаардлагагүй.', 'Loads fast on any phone, nothing to install.') },
  ],
  forDevelopers: t(
    'Барилгын компаниудад туршилтын хөтөлбөр нээлттэй байна. Нэг төсөл дээр үнэ төлбөргүй туршиж, худалдан авагчдын хүсэлт хэрхэн өсөхийг өөрөө хараарай.',
    'Pilot program open for developers: try it free on one project and see how buyer requests grow.',
  ),
  about: {
    story: t(
      'Бид Улаанбаатарт байрлах программ хангамжийн жижиг баг. Шинэ байр худалдан авах нь амьдралын хамгийн том шийдвэрүүдийн нэг боловч ихэнх хүмүүс зөвхөн хавтгай зураг, тоглоомын загвар байшингаар шийдвэр гаргадаг. Бид үүнийг өөрчлөхийг зорьж байна.',
      'We are a small software team in Ulaanbaatar. Buying a new apartment is one of the biggest decisions in life, yet most people decide from flat drawings and a scale model. We want to change that.',
    ),
    mission: t('Худалдан авагч бүр шийдвэрээ гаргахаасаа өмнө байраа бодитоор харах ёстой.', 'Every buyer should see their home for real before they decide.'),
    values: [
      { title: t('Ил тод', 'Transparent'), text: t('Бодит хэмжээ, бодит нарны гэрэл, бодит үнэ.', 'Real sizes, real sunlight, real prices.') },
      { title: t('Энгийн', 'Simple'), text: t('Утсаараа нэг товшоод л үзнэ.', 'One tap on a phone, nothing to install.') },
      { title: t('Орон нутгийн', 'Local'), text: t('Монгол хэл, монгол хотхонд зориулсан.', 'Built in Mongolian, for Mongolian housing.') },
    ],
    team: [
      { name: 'Баяр', role: t('Үүсгэн байгуулагч, инженер', 'Founder, engineer') },
      { name: '—', role: t('Борлуулалт (удахгүй)', 'Sales (coming soon)') },
    ],
  },
  contact: {
    // fill in before launch; empty values are hidden on the site
    phone: '',
    email: '',
    address: t('Улаанбаатар хот, Сүхбаатар дүүрэг', 'Sükhbaatar District, Ulaanbaatar'),
    hours: t('Даваа–Баасан 09:00–18:00', 'Mon–Fri 09:00–18:00'),
    mapUrl: 'https://www.openstreetmap.org/#map=15/47.9185/106.9176',
  } satisfies Contact,
  // add real pages before launch; an empty list hides the icons
  socials: [] as Social[],
}

// ---------------- housing projects ----------------
// The first project uses the building data the site loads (sample complex, published or imported).
export const PROJECTS: Project[] = [
  {
    slug: 'sample',
    location: { lat: 47.920194, lon: 106.964139 }, // 47°55'12.7"N 106°57'50.9"E
    name: t('Жишээ хотхон', 'Sample Residence'),
    tagline: t('Ногоон хашаа, өдөр өнжүүлэх төв, үйлчилгээний төвтэй 4 байрны хотхон', 'Four towers around a green courtyard, with a daycare and a service building'),
    district: t('Хан-Уул дүүрэг, Улаанбаатар', 'Khan-Uul District, Ulaanbaatar'),
    delivery: t('2028 оны 3-р улиралд ашиглалтад орно', 'Ready in Q3 2028'),
    status: 'selling',
    highlights: [
      { icon: '🌳', title: t('Хаалттай хашаа', 'Private courtyard'), text: t('Машингүй дотор хашаа, хүүхдийн тоглоомын талбай', 'Car-free inner courtyard with a playground') },
      { icon: '🚗', title: t('Газар доорх зогсоол', 'Underground parking'), text: t('Айл бүрт зогсоолын байр сонгох боломжтой', 'A parking space available for every apartment') },
      { icon: '🏫', title: t('Сургууль, цэцэрлэг ойр', 'Schools nearby'), text: t('Сургууль, цэцэрлэг 5 минутын зайд', 'School and kindergarten within 5 minutes') },
      { icon: '🔥', title: t('Төвийн дулаан', 'Central heating'), text: t('Төвийн дулаан, ус, цахилгаан бүрэн', 'Connected to central heating, water and power') },
    ],
    developer: {
      name: 'Жишээ Констракшн ХХК',
      about: t(
        '2010 оноос хойш Улаанбаатарт орон сууцны барилга барьж буй компани. Бид чанартай материал, цагтаа хүлээлгэн өгөх зарчимд тулгуурладаг.',
        'Building residential housing in Ulaanbaatar since 2010, with quality materials and on-time delivery.',
      ),
      founded: 2010,
      delivered: 12,
      apartmentsBuilt: 2400,
      contact: {
        phone: '+976 7700 0000',
        phone2: '+976 9900 1111',
        email: 'sales@example.mn',
        address: t('Хан-Уул дүүрэг, 15-р хороо, борлуулалтын төв', 'Sales office, 15th khoroo, Khan-Uul District'),
        hours: t('Өдөр бүр 10:00–19:00', 'Every day 10:00–19:00'),
        mapUrl: 'https://www.openstreetmap.org/#map=16/47.8864/106.9057',
      },
      socials: [
        { name: 'facebook', url: 'https://facebook.com/' },
        { name: 'instagram', url: 'https://instagram.com/' },
      ],
    },
    buying: [
      { title: t('Урьдчилгаа', 'Down payment'), text: t('Гэрээ байгуулахад үнийн дүнгийн 30%. Үлдэгдлийг барилгын явцаар хуваан төлнө.', '30% of the price when signing; the rest in instalments during construction.') },
      { title: t('Ипотекийн зээл', 'Mortgage'), text: t('Хамтрагч банкуудаар дамжуулан ипотекийн зээл авах боломжтой. Борлуулалтын ажилтан бичиг баримтад тусална.', 'Mortgages available through partner banks; our sales team helps with the paperwork.') },
      { title: t('Шаардлагатай бичиг баримт', 'Documents needed'), text: t('Иргэний үнэмлэх, орлогын тодорхойлолт (зээлээр авах бол), гэрлэлтийн гэрчилгээ (хамтран өмчлөх бол).', 'ID card, proof of income (for a mortgage), marriage certificate (for joint ownership).') },
      { title: t('Захиалга', 'Reservation'), text: t('Сонгосон орон сууцаа 7 хоног хүртэл захиалж, таны нэр дээр хадгалуулж болно. Энэ хугацаанд өөр хүнд зарахгүй.', 'We keep the apartment you choose in your name for up to 7 days. It is not sold to anyone else in that time.') },
    ],
    faq: [
      { q: t('Байр хэзээ ашиглалтад орох вэ?', 'When will the apartments be ready?'), a: t('2028 оны 3-р улиралд ашиглалтад орж, түлхүүр хүлээлгэн өгнө.', 'Handover is planned for Q3 2028.') },
      { q: t('3D дээр харагдаж буй хэмжээ бодит уу?', 'Are the sizes in 3D real?'), a: t('Тийм, 3D загварыг зураг төслийн бодит хэмжээгээр бүтээсэн. Тавилга нь зөвхөн жишээ.', 'Yes, the 3D model is built from the real plan dimensions. Furniture is only an example.') },
      { q: t('Үнэ өөрчлөгдөх үү?', 'Can prices change?'), a: t('Сайт дээрх үнэ одоогийн үнэ. Гэрээ байгуулсны дараа таны үнэ өөрчлөгдөхгүй.', 'Prices on the site are current. Once you sign, your price is fixed.') },
      { q: t('Байраа биечлэн үзэж болох уу?', 'Can I visit in person?'), a: t('Тийм, «Уулзалт товлох» товч дарж цаг товлоорой. Загвар байр борлуулалтын төвд бий.', 'Yes, tap "Book a meeting" to schedule. A model apartment is at the sales office.') },
      { q: t('Зогсоол үнэд орсон уу?', 'Is parking included?'), a: t('Үгүй, зогсоолыг тусад нь худалдаж авна.', 'No, parking spaces are sold separately.') },
    ],
  },
]

/** Projects built into the site (their 3D comes from src/data); more are added in admin. */
export const BUILT_IN_SLUGS = PROJECTS.map((p) => p.slug)

/**
 * The project whose 3D model is loaded. Set once at start-up (src/boot.ts) from the address,
 * before the rest of the app is loaded; opening another project reloads the page.
 */
export let DEFAULT_PROJECT: Project = PROJECTS[0]
/** 3D model of an admin-added project (null for built-in projects) */
export let ACTIVE_MODEL: unknown = null

export function addProjects(list: Project[]) {
  for (const p of list) if (!PROJECTS.some((x) => x.slug === p.slug)) PROJECTS.push(p)
}
export function setActiveProject(p: Project, model: unknown) {
  addProjects([p])
  DEFAULT_PROJECT = PROJECTS.find((x) => x.slug === p.slug)!
  ACTIVE_MODEL = model
}
export const findProject = (slug: string | undefined) => PROJECTS.find((p) => p.slug === slug) ?? null
