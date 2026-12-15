// The developer's real floor plans, traced from their sales sheets (A–Q).
// Every room's area matches the sheets' tables; balconies are counted at 50% as on the sheets.
import type { BuildingSpec, ComplexSpec, Plan, R } from '../plan/types'
import p1Typ from './real/plan_1R_typ.json'
import p1F34 from './real/plan_1R_f34.json'
import p1F2 from './real/plan_1R_f2.json'
import p4Typ from './real/plan_4R_typ.json'
import p4F2 from './real/plan_4R_f2.json'
import { LONG_PLAN } from './sample'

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
  }
}
const widthOf = (...ps: Plan[]) => Math.max(...ps.flatMap((p) => [...p.walls, ...p.windows].map((r) => r.x1)))

const base = {
  address: 'Ulaanbaatar',
  groundIsLobby: true, // shops and the lobby
  floorHeight: 3,
  wallHeight: 2.7,
  basePricePerM2: 4_500_000,
  northAngle: 0,
  facade: { style: 'metal' as const, color: '#b5653c' },
}
const FLOORS = 20

function block1R(mirror: boolean): Pick<BuildingSpec, 'plan' | 'floorPlans'> {
  const ps = [plan(p1Typ), plan(p1F34), plan(p1F2)]
  const w = widthOf(...ps)
  const [typ, f34, f2] = mirror ? ps.map((p) => mirrorPlan(p, w)) : ps
  return { plan: typ, floorPlans: [{ from: 2, to: 2, plan: f2 }, { from: 3, to: 4, plan: f34 }] }
}
function block4R(mirror: boolean): Pick<BuildingSpec, 'plan' | 'floorPlans'> {
  const ps = [plan(p4Typ), plan(p4F2)]
  const w = widthOf(...ps)
  const [typ, f2] = mirror ? ps.map((p) => mirrorPlan(p, w)) : ps
  return { plan: typ, floorPlans: [{ from: 2, to: 2, plan: f2 }] }
}

// Site in metres, y down. Corner blocks ≈ 30.6 × 27.4 m; middle blocks keep the sample plan for now.
const GAP = 9
const CW = 30.6
const CH = 27.4
const COURT = 30
const MID_X = CW + GAP
const RIGHT_X = MID_X + 28 + GAP
const BOTTOM_Y = CH + COURT

export const REAL_COMPLEX: ComplexSpec = {
  name: 'Жишээ хотхон',
  address: 'Ulaanbaatar',
  northAngle: 0,
  buildings: [
    { id: '1', label: '1', x: RIGHT_X, y: BOTTOM_Y, spec: { ...base, name: '1', floors: FLOORS, ...block1R(false) } },
    { id: '2', label: '2', x: 0, y: BOTTOM_Y, spec: { ...base, name: '2', floors: FLOORS, ...block1R(true) } },
    { id: '3', label: '3', x: 0, y: 0, spec: { ...base, name: '3', floors: FLOORS, ...block4R(true) } },
    { id: '4', label: '4', x: RIGHT_X, y: 0, spec: { ...base, name: '4', floors: FLOORS, ...block4R(false) } },
    { id: '5', label: '5', x: MID_X, y: BOTTOM_Y + (CH - 14) / 2, spec: { ...base, name: '5', floors: FLOORS, plan: LONG_PLAN } },
    { id: '6', label: '6', x: MID_X, y: (CH - 14) / 2, spec: { ...base, name: '6', floors: FLOORS, plan: LONG_PLAN } },
  ],
  // area 7: the shared courtyard (to be landscaped)
  courtyard: [{ x0: 6, y0: CH + 5, x1: RIGHT_X + CW - 6, y1: BOTTOM_Y - 5 }],
}
