// 360° photo tours of the model houses (designer renders or camera photos, 2:1 equirectangular).
// A tour belongs to one apartment type: list its letters in `slots` and every apartment of that
// type (7A, 12A, …) gets a "360° фото аялал" button. Hotspots are placed by their pixel position in
// the panorama (u = x / width, v = y / height), so they can be read straight off the image.
import type { L } from './site'

/** the baked apartment, its light texture (a smaller one for phones) and the source plan point that is its origin */
type Model = { src: string; light: string; lightSmall: string; origin: [number, number] }
function modelOf(id: string, origin: [number, number]): Model {
  const dir = `/tours/${id}/model`
  return { src: `${dir}/apartment.glb`, light: `${dir}/light.jpg`, lightSmall: `${dir}/light-2k.jpg`, origin }
}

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
  /** where the top-down picture `plan` sits on the source floor plan, in metres: [x0, y0, x1, y1] */
  planBounds?: [number, number, number, number]
  /** the baked 3D apartment (.glb) and the point of the source plan that is its origin, in metres */
  model?: Model
  /** flat picture for cards (a perspective view cut from a panorama) */
  cover?: string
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
    cover: '/img/renders/model-living.jpg',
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
  name: t('E загварын байр (3D рендер)', 'Type E apartment (3D render)'),
  slots: ['E'],
  plan: '/tours/render-e/plan.jpg',
  planBounds: [21.15, 1.05, 30.55, 10.45],
  model: modelOf('render-e', [26.35, 7.7]),
  cover: '/img/renders/e-living.jpg',
  note: t('Компьютерийн рендер. Тавилга, чимэглэл үнэд ороогүй.', 'Computer render. Furniture and decor are not included in the price.'),
  scenes: [
    {
      id: 'living',
      name: t('Зочны өрөө', 'Living room'),
      image: '/tours/render-e/living.jpg',
      startU: 0.0528,
      plan: { x: 0.665, y: 0.803 },
      hotspots: [{ to: 'hall', u: 0.9885, v: 0.5412 }, { to: 'kitchen', u: 0.1348, v: 0.5356 }],
    },
    {
      id: 'kitchen',
      name: t('Гал тогоо, хоолны хэсэг', 'Kitchen & dining'),
      image: '/tours/render-e/kitchen.jpg',
      startU: 0.3822,
      plan: { x: 0.191, y: 0.404 },
      hotspots: [{ to: 'living', u: 0.5628, v: 0.5722 }, { to: 'bedroom', u: 0.4717, v: 0.5558 }],
    },
    {
      id: 'bedroom',
      name: t('Унтлагын өрөө', 'Bedroom'),
      image: '/tours/render-e/bedroom.jpg',
      startU: 0.6784,
      plan: { x: 0.553, y: 0.213 },
      hotspots: [{ to: 'kitchen', u: 0.8436, v: 0.5861 }],
    },
    {
      id: 'bath',
      name: t('Ариун цэврийн өрөө', 'Bathroom'),
      image: '/tours/render-e/bath.jpg',
      startU: 0.4309,
      plan: { x: 0.197, y: 0.670 },
      hotspots: [{ to: 'hall', u: 0.7743, v: 0.691 }],
    },
    {
      id: 'hall',
      name: t('Үүдний өрөө', 'Entrance hall'),
      image: '/tours/render-e/hall.jpg',
      startU: 0.4948,
      plan: { x: 0.191, y: 0.835 },
      hotspots: [{ to: 'living', u: 0.492, v: 0.6344 }, { to: 'bath', u: 0.2412, v: 0.6474 }],
    },
  ],
})

// Type A, "Graphite & Oak" (building 1).
TOURS.push({
  id: 'render-a',
  project: 'sample',
  name: t('A загварын байр (3D рендер)', 'Type A apartment (3D render)'),
  slots: ['A'],
  plan: '/tours/render-a/plan.jpg',
  planBounds: [-0.1, 9.35, 14.25, 17.95],
  model: modelOf('render-a', [7.1, 13.6]),
  cover: '/img/renders/a-kitchen-photo.jpg',
  note: t('Компьютерийн рендер. Тавилга, чимэглэл үнэд ороогүй.', 'Computer render. Furniture and decor are not included in the price.'),
  scenes: [
    {
      id: 'living',
      name: t('Зочны өрөө', 'Living room'),
      image: '/tours/render-a/living.jpg',
      startU: 0.233,
      plan: { x: 0.585, y: 0.459 },
      hotspots: [{ to: 'kitchen', u: 0.5822, v: 0.5664 }, { to: 'bedroom2', u: 0.9792, v: 0.5734 }, { to: 'bedroom1', u: 0.945, v: 0.5412 }, { to: 'bath1', u: 0.7657, v: 0.556 }],
    },
    {
      id: 'kitchen',
      name: t('Гал тогоо, хоолны хэсэг', 'Kitchen & dining'),
      image: '/tours/render-a/kitchen.jpg',
      startU: 0.3556,
      plan: { x: 0.714, y: 0.581 },
      hotspots: [{ to: 'living', u: 0.0822, v: 0.5664 }, { to: 'bath1', u: 0.9028, v: 0.5553 }],
    },
    {
      id: 'bedroom2',
      name: t('Том унтлагын өрөө', 'Main bedroom'),
      image: '/tours/render-a/bedroom2.jpg',
      startU: 0.494,
      plan: { x: 0.268, y: 0.256 },
      hotspots: [{ to: 'living', u: 0.599, v: 0.5437 }],
    },
    {
      id: 'bedroom1',
      name: t('Унтлагын өрөө', 'Bedroom'),
      image: '/tours/render-a/bedroom1.jpg',
      startU: 0.754,
      plan: { x: 0.268, y: 0.657 },
      hotspots: [{ to: 'living', u: 0.4384, v: 0.5987 }, { to: 'bath2', u: 0.6363, v: 0.571 }],
    },
    {
      id: 'bath1',
      name: t('Ариун цэврийн өрөө', 'Bathroom'),
      image: '/tours/render-a/bath1.jpg',
      startU: 0.7667,
      plan: { x: 0.571, y: 0.849 },
      hotspots: [{ to: 'living', u: 0.2404, v: 0.6579 }, { to: 'kitchen', u: 0.2404, v: 0.6579 }],
    },
    {
      id: 'bath2',
      name: t('Ариун цэврийн өрөө 2', 'Ensuite bathroom'),
      image: '/tours/render-a/bath2.jpg',
      startU: 0.3144,
      plan: { x: 0.408, y: 0.814 },
      hotspots: [{ to: 'bedroom1', u: 0.9664, v: 0.6786 }],
    },
  ],
})

// Type B, "Warm Japandi" (building 1).
TOURS.push({
  id: 'render-b',
  project: 'sample',
  name: t('B загварын байр (3D рендер)', 'Type B apartment (3D render)'),
  slots: ['B'],
  plan: '/tours/render-b/plan.jpg',
  planBounds: [-0.1, 17.6, 14.25, 26.0],
  model: modelOf('render-b', [7.1, 21.7]),
  cover: '/img/renders/b-living.jpg',
  note: t('Компьютерийн рендер. Тавилга, чимэглэл үнэд ороогүй.', 'Computer render. Furniture and decor are not included in the price.'),
  scenes: [
    {
      id: 'living',
      name: t('Зочны өрөө', 'Living room'),
      image: '/tours/render-b/living.jpg',
      startU: 0.7216,
      plan: { x: 0.868, y: 0.470 },
      hotspots: [{ to: 'kitchen', u: 0.9789, v: 0.547 }, { to: 'hall', u: 0.321, v: 0.608 }],
    },
    {
      id: 'kitchen',
      name: t('Гал тогоо, хоолны хэсэг', 'Kitchen & dining'),
      image: '/tours/render-b/kitchen.jpg',
      startU: 0.8708,
      plan: { x: 0.659, y: 0.518 },
      hotspots: [{ to: 'living', u: 0.4789, v: 0.547 }, { to: 'bath1', u: 0.3114, v: 0.5811 }, { to: 'bedroom1', u: 0.055, v: 0.5358 }, { to: 'bedroom2', u: 0.0177, v: 0.5479 }],
    },
    {
      id: 'bedroom1',
      name: t('Том унтлагын өрөө', 'Main bedroom'),
      image: '/tours/render-b/bedroom1.jpg',
      startU: 0.25,
      plan: { x: 0.307, y: 0.351 },
      hotspots: [{ to: 'kitchen', u: 0.5637, v: 0.5982 }, { to: 'bath2', u: 0.411, v: 0.5447 }],
    },
    {
      id: 'bedroom2',
      name: t('Унтлагын өрөө', 'Bedroom'),
      image: '/tours/render-b/bedroom2.jpg',
      startU: 0.744,
      plan: { x: 0.314, y: 0.613 },
      hotspots: [{ to: 'kitchen', u: 0.4327, v: 0.5644 }],
    },
    {
      id: 'bath1',
      name: t('Ариун цэврийн өрөө', 'Bathroom'),
      image: '/tours/render-b/bath1.jpg',
      startU: 0.4915,
      plan: { x: 0.728, y: 0.226 },
      hotspots: [{ to: 'kitchen', u: 0.8122, v: 0.6449 }],
    },
    {
      id: 'bath2',
      name: t('Ариун цэврийн өрөө 2', 'Ensuite bathroom'),
      image: '/tours/render-b/bath2.jpg',
      startU: 0.75,
      plan: { x: 0.547, y: 0.202 },
      hotspots: [{ to: 'bedroom1', u: 0.0844, v: 0.652 }],
    },
    {
      id: 'hall',
      name: t('Үүдний өрөө', 'Entrance hall'),
      image: '/tours/render-b/hall.jpg',
      startU: 0.7528,
      plan: { x: 0.909, y: 0.190 },
      hotspots: [{ to: 'living', u: 0.7566, v: 0.6141 }],
    },
  ],
})

// Type F, "Hotel Suite" (building 1).
TOURS.push({
  id: 'render-f',
  project: 'sample',
  name: t('F загварын байр (3D рендер)', 'Type F apartment (3D render)'),
  slots: ['F'],
  plan: '/tours/render-f/plan.jpg',
  planBounds: [13.75, 0.15, 21.7, 9.9],
  model: modelOf('render-f', [17.7, 4.9]),
  cover: '/img/renders/f-living.jpg',
  note: t('Компьютерийн рендер. Тавилга, чимэглэл үнэд ороогүй.', 'Computer render. Furniture and decor are not included in the price.'),
  scenes: [
    {
      id: 'living',
      name: t('Зочны өрөө', 'Living room'),
      image: '/tours/render-f/living.jpg',
      startU: 0.0802,
      plan: { x: 0.579, y: 0.467 },
      hotspots: [{ to: 'kitchen', u: 0.538, v: 0.5739 }, { to: 'bedroom', u: 0.8447, v: 0.5501 }, { to: 'bath1', u: 0.7589, v: 0.5466 }],
    },
    {
      id: 'kitchen',
      name: t('Гал тогоо, хоолны хэсэг', 'Kitchen & dining'),
      image: '/tours/render-f/kitchen.jpg',
      startU: 0.5598,
      plan: { x: 0.811, y: 0.513 },
      hotspots: [{ to: 'living', u: 0.038, v: 0.5739 }, { to: 'hall', u: 0.7378, v: 0.5544 }],
    },
    {
      id: 'bedroom',
      name: t('Унтлагын өрөө, хувцасны хэсэг', 'Bedroom & dressing area'),
      image: '/tours/render-f/bedroom.jpg',
      startU: 0.9757,
      plan: { x: 0.308, y: 0.405 },
      hotspots: [{ to: 'living', u: 0.7201, v: 0.5474 }, { to: 'bath2', u: 0.7894, v: 0.5384 }],
    },
    {
      id: 'bath2',
      name: t('Ариун цэврийн өрөө 2', 'Ensuite bathroom'),
      image: '/tours/render-f/bath2.jpg',
      startU: 0.7164,
      plan: { x: 0.189, y: 0.826 },
      hotspots: [{ to: 'bedroom', u: 0.2627, v: 0.7328 }],
    },
    {
      id: 'bath1',
      name: t('Ариун цэврийн өрөө', 'Bathroom'),
      image: '/tours/render-f/bath1.jpg',
      startU: 0.805,
      plan: { x: 0.560, y: 0.841 },
      hotspots: [{ to: 'living', u: 0.2447, v: 0.7047 }],
    },
    {
      id: 'hall',
      name: t('Үүдний өрөө', 'Entrance hall'),
      image: '/tours/render-f/hall.jpg',
      startU: 0.4734,
      plan: { x: 0.843, y: 0.882 },
      hotspots: [{ to: 'kitchen', u: 0.242, v: 0.6344 }],
    },
  ],
})

/** Apartment types with a baked 3D model but no 360° tour yet. Once the tour is rendered, move the
 *  planBounds and model lines into its TOURS entry and delete the line here. */
export const MODELS: { slot: string; project: string; planBounds: [number, number, number, number]; model: Model }[] = [
  { slot: 'C', project: 'sample', planBounds: [13.75, 17.55, 19.3, 27.25], model: modelOf('render-c', [16.5, 22.4]) },
  { slot: 'D', project: 'sample', planBounds: [21.15, 9.5, 30.35, 18.1], model: modelOf('render-d', [25.4, 13.6]) },
]

export const toursOf = (project: string) => TOURS.filter((x) => x.project === project)
export const tourForSlot = (project: string, slot: string) => TOURS.find((x) => x.project === project && x.slots.includes(slot)) ?? null
export const findTour = (id: string) => TOURS.find((x) => x.id === id) ?? null
