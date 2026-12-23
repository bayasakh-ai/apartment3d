// The Blender top-down picture of an apartment type, placed on the apartment in the 3D view.
// A tour's `planBounds` are on the source sheet (building 1); buildings made by mirroring or turning
// that sheet carry `planFrame`, and the picture is flipped the same way.
import { MODELS, tourForSlot, type Tour } from '../content/tours'
import { DEFAULT_PROJECT } from '../content/site'
import type { BuildingData, Unit } from '../data/building'

const SMALL = typeof window !== 'undefined' && Math.min(window.screen.width, window.screen.height) < 700

export type RenderedPlan = {
  /** its 360° tour, if it has been rendered */
  tour: Tour | null
  /** the picture's rectangle on this building's plan */
  rect: { x0: number; y0: number; x1: number; y1: number }
  flipX: boolean
  flipY: boolean
  /** a point of the picture (0..1 across, 0..1 down) on this building's plan */
  at: (u: number, v: number) => [number, number]
  /** where the baked model's origin sits on this building's plan, and how it is flipped */
  model: { src: string; light: string; x: number; y: number; sx: 1 | -1; sz: 1 | -1 } | null
}

export function renderedPlanFor(b: BuildingData, unit: Unit | null | undefined): RenderedPlan | null {
  if (!unit || unit.lease) return null
  // only the typical floor matches the rendered layout (floors 2–4 have their own sheets)
  if (b.planIndexOf(unit.floor) !== 0) return null
  const tour = tourForSlot(DEFAULT_PROJECT.slug, unit.slot)
  const alone = MODELS.find((m) => m.project === DEFAULT_PROJECT.slug && m.slot === unit.slot)
  const model = tour?.model ?? alone?.model
  const bounds = tour?.planBounds ?? alone?.planBounds
  if (!bounds || (!model && !tour?.plan)) return null
  const [x0, y0, x1, y1] = bounds
  const f = b.spec.planFrame
  const mx = f?.mirrorW ?? (f?.turn ? f.turn[0] : null)
  const my = f?.turn ? f.turn[1] : null
  const fx = (x: number) => (mx === null ? x : mx - x)
  const fy = (y: number) => (my === null ? y : my - y)
  const sx = (u: number) => fx(x0 + u * (x1 - x0))
  const sy = (v: number) => fy(y0 + v * (y1 - y0))
  return {
    tour,
    rect: { x0: Math.min(sx(0), sx(1)), x1: Math.max(sx(0), sx(1)), y0: Math.min(sy(0), sy(1)), y1: Math.max(sy(0), sy(1)) },
    flipX: mx !== null,
    flipY: my !== null,
    at: (u, v) => [sx(u), sy(v)],
    model: model
      ? { src: model.src, light: SMALL ? model.lightSmall : model.light, x: fx(model.origin[0]), y: fy(model.origin[1]), sx: mx === null ? 1 : -1, sz: my === null ? 1 : -1 }
      : null,
  }
}

/** The tour's address for one room, remembering where it was opened from (for its back button). */
export function tourHref(tour: Tour, sceneId?: string) {
  return `#/p/${tour.project}/tour/${tour.id}${sceneId ? `/${sceneId}` : ''}`
}
export function rememberTourFrom() {
  try {
    sessionStorage.setItem('apt3d-tour-from', window.location.hash)
  } catch {
    /* ignore */
  }
}
