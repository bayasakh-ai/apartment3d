// 360° photo tours of the model houses (designer renders or camera photos, 2:1 equirectangular).
// A tour belongs to one apartment type: list its letters in `slots` and every apartment of that
// type (7A, 12A, …) gets a "360° фото аялал" button. Hotspots are placed by their pixel position in
// the panorama (u = x / width, v = y / height), so they can be read straight off the image.
import type { L } from './site'

export type TourScene = {
  id: string
  name: L
  image: string
  /** where the view starts, as u (0..1 across the panorama) */
  startU?: number
  /** cover this many degrees around the floor point (hides a camera stand or a blurred table) */
  nadir?: number
  /** viewpoint on the overview picture, 0..1 */
  plan?: { x: number; y: number }
  hotspots: { to: string; u: number; v: number }[]
}
export type Tour = {
  id: string
  project: string
  name: L
  /** apartment letters this model house shows (empty until the developer confirms the type) */
  slots: string[]
  plan?: string
  note?: L
  scenes: TourScene[]
}

const t = (mn: string, en: string): L => ({ mn, en })

export const TOURS: Tour[] = [
  {
    id: 'model-1',
    project: 'sample',
    name: t('Загвар байр: 2 унтлагын өрөөтэй', 'Model house: 2 bedrooms'),
    slots: [], // TODO: the developer's apartment letter for this model house
    plan: '/tours/model-1/plan.jpg',
    note: t('Загвар байрны тавилга, чимэглэл үнэд ороогүй.', 'Model house furniture and decor are not included in the price.'),
    scenes: [
      {
        id: 'hall',
        name: t('Үүдний өрөө, гал тогоо', 'Hall and kitchen'),
        image: '/tours/model-1/hall.jpg',
        startU: 0.47,
        nadir: 11,
        plan: { x: 0.46, y: 0.56 },
        hotspots: [
          { to: 'living', u: 0.9, v: 0.58 },
          { to: 'bath', u: 0.1, v: 0.6 },
          { to: 'bedroom-1', u: 0.8, v: 0.58 },
        ],
      },
      {
        id: 'living',
        name: t('Зочны өрөө', 'Living room'),
        image: '/tours/model-1/living.jpg',
        startU: 0.5,
        nadir: 11,
        plan: { x: 0.41, y: 0.41 },
        hotspots: [
          { to: 'hall', u: 0.49, v: 0.58 },
          { to: 'bedroom-2', u: 0.385, v: 0.56 },
          { to: 'bedroom-1', u: 0.578, v: 0.56 },
        ],
      },
      {
        id: 'bath',
        name: t('Ариун цэврийн өрөө', 'Bathroom'),
        image: '/tours/model-1/bath.jpg',
        startU: 0.3,
        nadir: 11,
        plan: { x: 0.74, y: 0.44 },
        hotspots: [{ to: 'hall', u: 0.74, v: 0.6 }],
      },
      {
        id: 'bedroom-1',
        name: t('Унтлагын өрөө 1', 'Bedroom 1'),
        image: '/tours/model-1/bedroom-1.jpg',
        startU: 0.45,
        nadir: 11,
        plan: { x: 0.24, y: 0.55 },
        hotspots: [{ to: 'hall', u: 0.62, v: 0.56 }],
      },
      {
        id: 'bedroom-2',
        name: t('Унтлагын өрөө 2', 'Bedroom 2'),
        image: '/tours/model-1/bedroom-2.jpg',
        startU: 0.5,
        nadir: 11,
        plan: { x: 0.58, y: 0.24 },
        hotspots: [{ to: 'living', u: 0.43, v: 0.56 }],
      },
    ],
  },
]

// Rendered in Blender from the real floor plan (building 1, type E) — for types without a model house.
TOURS.push({
  id: 'render-e',
  project: 'sample',
  name: t('E төрлийн байр: зочны өрөө (3D рендер)', 'Type E apartment: living room (3D render)'),
  slots: ['E'],
  note: t('Компьютерийн рендер. Тавилга, чимэглэл үнэд ороогүй.', 'Computer render. Furniture and decor are not included in the price.'),
  scenes: [
    {
      id: 'living',
      name: t('Зочны өрөө', 'Living room'),
      image: '/tours/render-e/living.jpg',
      startU: 0.36,
      nadir: 9,
      hotspots: [],
    },
  ],
})

export const toursOf = (project: string) => TOURS.filter((x) => x.project === project)
export const tourForSlot = (project: string, slot: string) => TOURS.find((x) => x.project === project && x.slots.includes(slot)) ?? null
export const findTour = (id: string) => TOURS.find((x) => x.id === id) ?? null
