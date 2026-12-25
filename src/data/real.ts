// The developer's real floor plans, traced from their sales sheets (A–Q).
// Every room's area matches the sheets' tables; balconies are counted at 50% as on the sheets.
import type { BuildingSpec, ComplexSpec, Plan, R } from '../plan/types'
import p1Typ from './real/plan_1R_typ.json'
import p1F34 from './real/plan_1R_f34.json'
import p1F2 from './real/plan_1R_f2.json'
import p4Typ from './real/plan_4R_typ.json'
import p4F2 from './real/plan_4R_f2.json'
import pDay from './real/plan_daycare.json'
import pSvc from './real/plan_service.json'
import POS from './real/site_positions.json'

const plan = (p: unknown) => p as Plan

/** Mirror a plan left↔right (for the corner buildings on the other side of the site). */
export function mirrorPlan(p: Plan, width: number): Plan {
  const m = <T extends R>(r: T): T => ({ ...r, x0: width - r.x1, x1: width - r.x0 })
  return {
    walls: p.walls.map(m),
    windows: p.windows.map(m),
    solids: p.solids.map(m),
    rooms: p.rooms.map((r) => ({ ...r, rects: r.rects.map(m), cx: width - r.cx })),
    units: p.units,
    furniture: p.furniture.map(m),
    doors: p.doors?.map(m),
    core: p.core && {
      ...p.core,
      stairs: m(p.core.stairs),
      door: m(p.core.door),
      spine: [width - p.core.spine[1], width - p.core.spine[0]],
      lifts: p.core.lifts.map((l) => ({ ...l, shaft: m(l.shaft) })),
      lobby: 'w',
    },
  }
}
/** Turn a plan half a turn (building 3 is building 1's plan turned around). */
export function rotatePlan180(p: Plan, width: number, height: number): Plan {
  const m = <T extends R>(r: T): T => ({ ...r, x0: width - r.x1, x1: width - r.x0, y0: height - r.y1, y1: height - r.y0 })
  const face = { n: 's', s: 'n', w: 'e', e: 'w' } as const
  return {
    walls: p.walls.map(m),
    windows: p.windows.map(m),
    solids: p.solids.map(m),
    rooms: p.rooms.map((r) => ({ ...r, rects: r.rects.map(m), cx: width - r.cx, cy: height - r.cy })),
    units: p.units,
    furniture: p.furniture.map((f) => ({ ...m(f), face: f.face && face[f.face] })),
    doors: p.doors?.map(m),
    core: p.core && {
      ...p.core,
      stairs: m(p.core.stairs),
      door: m(p.core.door),
      spine: [width - p.core.spine[1], width - p.core.spine[0]],
      treads: [height - p.core.treads[1], height - p.core.treads[0]],
      landing: p.core.landing === 'n' ? 's' : 'n',
      lifts: p.core.lifts.map((l) => ({ shaft: m(l.shaft), door: [height - l.door[1], height - l.door[0]] as [number, number] })),
      lobby: 'w',
    },
  }
}
const heightOf = (...ps: Plan[]) => Math.max(...ps.flatMap((p) => [...p.walls, ...p.windows].map((r) => r.y1)))
const widthOf = (...ps: Plan[]) => Math.max(...ps.flatMap((p) => [...p.walls, ...p.windows].map((r) => r.x1)))

const base = {
  address: 'Ulaanbaatar',
  groundIsLobby: true, // shops and the lobby
  floorHeight: 3,
  wallHeight: 2.7,
  basePricePerM2: 4_500_000,
  northAngle: 0,
  facade: { style: 'panel' as const, color: '#e9d5bc' },
}
const FLOORS = 20

function block1R(mirror: boolean): Pick<BuildingSpec, 'plan' | 'floorPlans' | 'planFrame'> {
  const ps = [plan(p1Typ), plan(p1F34), plan(p1F2)]
  const w = widthOf(...ps)
  const [typ, f34, f2] = mirror ? ps.map((p) => mirrorPlan(p, w)) : ps
  return { plan: typ, floorPlans: [{ from: 2, to: 2, plan: f2 }, { from: 3, to: 4, plan: f34 }], ...(mirror ? { planFrame: { mirrorW: w } } : {}) }
}
/** Building 3: the typical 1R plan turned 180° on every floor (the site plan shows its A/B wing on floor 2 too). */
function block1Rturned(): Pick<BuildingSpec, 'plan' | 'floorPlans' | 'planFrame'> {
  const p = plan(p1Typ)
  return { plan: rotatePlan180(p, widthOf(p), heightOf(p)), planFrame: { turn: [widthOf(p), heightOf(p)] } }
}
function block4R(mirror: boolean): Pick<BuildingSpec, 'plan' | 'floorPlans'> {
  const ps = [plan(p4Typ), plan(p4F2)]
  const w = widthOf(...ps)
  const [typ, f2] = mirror ? ps.map((p) => mirrorPlan(p, w)) : ps
  return { plan: typ, floorPlans: [{ from: 2, to: 2, plan: f2 }] }
}

// Site in metres, y down (north up), read off the developer's combined floor-2 site plan:
// each building's plan corner was matched onto that drawing (20.45 px per metre).
const P = POS as unknown as Record<string, [number, number]>
const lowRise = { ...base, groundIsLobby: false, floors: 2, basePricePerM2: 0 }

// the name boards stand on two towers across the corner from each other, so one faces every direction
const SIGN = '/img/brand/delgerekh-board.webp'

export const REAL_COMPLEX: ComplexSpec = {
  name: 'Delgerekh',
  address: 'Ulaanbaatar',
  northAngle: 0,
  buildings: [
    { id: '1', label: '1', x: P['1'][0], y: P['1'][1], spec: { ...base, name: '1', floors: FLOORS, sign: { src: SIGN, sides: ['S', 'E'] }, ...block1R(false) } },
    { id: '2', label: '2', x: P['2'][0], y: P['2'][1], spec: { ...base, name: '2', floors: FLOORS, ...block1R(true) } },
    { id: '3', label: '3', x: P['3'][0], y: P['3'][1], spec: { ...base, name: '3', floors: FLOORS, sign: { src: SIGN, sides: ['N', 'W'] }, ...block1Rturned() } },
    { id: '4', label: '4', x: P['4'][0], y: P['4'][1], spec: { ...base, name: '4', floors: FLOORS, ...block4R(false) } },
    // F-block: shops and offices for lease, 2 floors (the sheet shows floor 2; floor 1 assumed the same)
    { id: '5', label: '5', x: P['5'][0], y: P['5'][1], spec: { ...lowRise, name: 'Service', use: 'service', plan: plan(pSvc) } },
    // G-block: daycare, 2 floors (floor 2 as drawn; floor 1 assumed the same)
    { id: '6', label: '6', x: P['6'][0], y: P['6'][1], spec: { ...lowRise, name: 'Daycare', use: 'daycare', plan: plan(pDay) } },
  ],
  // area 7: the shared courtyard (to be landscaped)
  // area 7: the courtyard with its driveway loop (drawn from the site plan, see CourtyardGround)
  courtyard: [{ x0: 33.3, y0: 28.6, x1: 104.4, y1: 48.0 }],
}
