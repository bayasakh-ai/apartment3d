# Apartment 3D

Interactive 3D apartment selector for residential buildings: pick a floor, pick a unit, step inside its rooms, and see real sunlight at any time of day. The 3D is **generated from floor-plan dimensions**, so a new building is a data file, not a modeling job.

Built with React, TypeScript, Vite, React Three Fiber (three.js), drei and zustand.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (also reachable from your phone on the same Wi-Fi)
npm run build      # type-check + production build into dist/
```

## How it works

| View | What you see | Camera |
|---|---|---|
| Building | Facade, hover/tap a floor | Orbit around the tower |
| Floor | Floors above lift away; units colored by status, walls cut at 1.2 m like a plan | Angled top-down |
| Unit | Full-height walls, furniture, room labels with m² | Dollhouse view from the window side |
| Room | Stand inside, wide lens, ceiling on, sun through the windows | Look around from one spot |

The time slider moves the sun and switches the building lights on at night.

## Plan tracer (`#/editor`)

Open `http://localhost:5173/#/editor` (or the "Plan tracer" link in the viewer) to turn a floor-plan image into unit data:

1. **Load image**: PNG/JPG of one unit (export PDF pages as images for now).
2. **Scale** (S): click both ends of a dimension you know, type the real length. Everything is in meters from then on.
3. **Room** (R): drag a rectangle per room. Edges snap to neighbouring rooms and to a 5 cm grid. Fix exact sizes in the side panel.
4. **Door** (D) / **Window** (W): drag along a wall; it snaps onto the nearest room edge.
5. Set **Window side** (which side of the image is the facade), name the rooms, check the warnings and the 3D preview.
6. **Copy as TypeScript** and paste into `src/data/unitTypes.ts`, or **Download unit JSON**. **Save tracing** keeps your work to continue later.

Work is autosaved in the browser. Shortcuts: V select, H pan, Delete, Ctrl+Z, scroll to zoom, right-drag to pan.

## Project layout

```
src/
  data/
    types.ts       plan data model (meters)
    unitTypes.ts   unit layouts: rooms, doors, windows, furniture   <- real plans go here
    building.ts    floors, unit placement, status, prices           <- real building goes here
  geometry/
    walls.ts       rooms + openings -> wall / glass boxes, section cut
  scene/           three.js scene: exterior, floor interior, camera, sun & sky
  ui/              panel, breadcrumbs, time slider
  editor/          plan tracer: image + scale + rooms/doors/windows -> UnitType
  store.ts         app state (view, floor, unit, room, hour, filters)
```

## Data model (all sizes in meters)

A unit type is a list of axis-aligned rooms plus openings. `y = 0` is the window wall; `y = depth` is the corridor wall with the entry door.

```ts
plan: [{ id: 'living', name: 'Living room', kind: 'living', x: 0, y: 0, w: 5, d: 4 }, ...]
openings: [
  { kind: 'door',   axis: 'h', at: 6, from: 2,   to: 3 },   // wall along x at y = 6
  { kind: 'window', axis: 'h', at: 0, from: 0.8, to: 4.2 },
  { kind: 'door',   axis: 'v', at: 5, from: 3,   to: 3.9 }, // wall along y at x = 5
]
```

Walls are generated from room edges; shared edges are merged so each wall is drawn once, then doors and windows are cut out.

Units are placed on the floor plate with `{ x, y, rot: 0 | 180 }`; 180 mirrors a unit to the other side of the corridor.

## Roadmap

- [x] Plan tracer: floor-plan image -> unit data
- [ ] Replace sample data with a real building (floor plans + building plan)
- [ ] Non-rectangular rooms (polygons), balconies, wall thickness from plans
- [ ] Load buildings from JSON / an admin page so sales staff can update status and prices
- [ ] Real solar position for Ulaanbaatar (47.9° N) with a date picker
- [ ] Real window views per floor (drone photos at each height)
- [ ] Finish packages and furniture options with prices
- [ ] Mortgage calculator, lead form wired to a backend, sales analytics
- [ ] Mongolian / English language switch
- [ ] Code-split three.js for faster first load on phones
