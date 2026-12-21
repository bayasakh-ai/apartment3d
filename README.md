# Apartment 3D

Interactive 3D apartment selector for residential buildings: pick a floor, pick a unit, step inside its rooms, and see real sunlight at any time of day. The 3D is **generated from the floor plan**: upload a plan image, and walls, windows, doors and rooms are detected automatically. No 3D modeling needed.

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

**Performance.** From outside, buildings are drawn as shells only: outer walls, windows and one slab plate per floor (`src/plan/shell.ts`). Inner walls are built only when a floor is opened (`interiorOf` in `src/scene/geoms.ts`). The canvas renders on demand, so nothing is drawn while the view is still, and the sun's shadow map is redrawn only when something that casts a shadow changes (`src/scene/frame.ts`). Add `?perf` before the `#` to get `window.__gl` (render stats) in the browser console.

## Website pages

| Address | Page |
|---|---|
| `/` | Product home: hero, how it works, features, projects, demo request form |
| `/#/about`, `/#/contact` | About us; contact form and contact cards |
| `/#/p/sample` | Project page: key facts, apartment types with live prices and availability, site plan, developer, how to buy, FAQ, question form |
| `/#/saved` | Apartments the visitor saved with ♥ (kept in their browser) |
| `/#/p/sample/3d…` | The 3D viewer (deep links: `…/3d/b/3/unit/903`); older `#/b/…` links redirect here |
| `/#/admin`, `/#/qr`, `/#/import` | Staff tools |

**All texts, names, phones, addresses and FAQ are in `src/content/site.ts`** (Mongolian + English, placeholders for now). Page images are real screenshots in `public/img/`.

Navigation floats on every public page: a glass header on desktop, a glass tab bar with a raised 3D button on phones, and a side menu (☰) with every page, language, dark mode and settings. **Settings** has light/dark theme, language, 3D quality (Auto / High / Battery saver), shadows, smooth camera and price format, saved per visitor.

### Design ("Harbor & Brass", from the Claude Design UI kit)

- Colours, radii and glass are CSS variables at the top of `src/styles.css`: Ink `#0F1B2D`, Harbor `#1F4E5F`, Brass `#C9A26B`, Mist `#F3F5F7`, Slate `#5B6676`. Light is the default; `[data-theme='dark']` holds the dark values. Staff tools use `[data-theme='tool']` and keep the original dark look.
- Fonts: Manrope (headings) and Inter (body), self-hosted from npm (`@fontsource/*`). The kit's Plus Jakarta Sans has no basic Cyrillic, so Manrope stands in for Mongolian headings.
- Buttons are pills (brass = main action, harbor-mist = soft, glass on dark). Glass = translucent fill + `blur(24px) saturate(170%)` + a 1px top highlight instead of a border.

## Real floor plans

Buildings 1–4 use the developer's real plans (`src/data/real/`, traced from their A–Q sales sheets with `tools/trace/`). Every apartment's area equals the sheet's total, room by room; balconies count 50% as on the sheets.

| Building | Plan | Floors |
|---|---|---|
| 1 (bottom right), 2 (bottom left, mirrored) | 1R block | 2: N, O, P, C, D, E · 3–4: N, O, F, C, D, E · 5–20: A–F |
| 3 (top left) | 1R block turned 180° | 2–20: A–F (as on the site plan) |
| 4 (top right) | 4R block | 2: G–L, Q · 3–20: G–M |
| 5 (F-block, bottom middle) | service building, 2 floors | rental units T4–T11 per floor, **for lease** (lease enquiries arrive in admin as "Түрээс") |
| 6 (G-block, top middle) | daycare, 2 floors | info only: group rooms, kitchen, medical room |

Positions, building 3's orientation, the daycare and service plans and the courtyard come from the developer's combined floor-2 site plan (north up): each traced plan was matched onto that drawing (`tools/trace/sitereg.py`, 20.45 px per metre). The courtyard ground (`public/img/site-ground.jpg`: driveway loop, lawn, paths, planting beds) is drawn from the same sheet (`tools/trace/ground.py`). Floor 1 of the low-rise buildings is assumed equal to floor 2.

All buildings have 20 floors; the ground floor is shops and the lobby. Apartment numbers are floor + letter (`7A`). A building can have several plans (`floorPlans` in `BuildingSpec`); floors that share a plan share geometry. The sheets call room 4 of N and O a bedroom at 4.3 m²; the renders show a bathroom, so it is shown as one.

Furniture is placed automatically per room (`src/plan/furnish.ts`) and drawn with low-poly models (`src/scene/furnitureModels.ts`): sofa with cushions, bed with pillows and nightstands, kitchen run with sink, hob, upper cabinets and fridge, dining set, TV unit, rug, bath, toilet, vanity with mirror, wardrobe, shoe cabinet and plants.

## Interior finishes

"Дотор засал" on every apartment (open in room view) lets buyers try 6 floors (light oak, walnut, herringbone, grey oak, porcelain tile, marble) and 6 wall finishes (white, beige, sage paint; striped, art-deco and leaf wallpaper). All are drawn in code (`src/scene/finishes.ts`), no image downloads. Bathrooms keep tiles; from above, walls show the finish's plain colour and the pattern appears inside rooms.

## Mortgage calculator

Every apartment in 3D has a "Зээлийн тооцоолуур" (monthly payment from price, down payment, term and rate), and the project page has one with a free price field. Loan options come from `LOAN_PRESETS` in `src/content/site.ts` (the government 6% mortgage: 30% down, up to 30 years, up to MNT 150 million; and a ~16% bank loan) or from each project's own list in admin.

## Projects (admin → Төслүүд)

The built-in project (`sample`) lives in code. More projects are added in admin without code:

1. **+ Шинэ төсөл**: address (`#/p/<slug>`), name, tagline, location, delivery, cover picture, developer and contacts, highlights, how-to-buy, FAQ and loan options, all in МН/EN.
2. **3D model**: upload the building JSON from the import tool (`#/import` → Download building JSON; several files become buildings side by side), use the building imported in this browser, or copy the sample complex.
3. Tick **Сайт дээр нийтлэх** and save. The project appears on the home page and at `#/p/<slug>`.
4. **Удирдах** switches admin to that project: the Байрнууд tab then sets its prices and statuses.

Projects are stored in D1 (`projects` table; the 3D model gzipped, about 10× smaller). Unit statuses of admin-added projects are stored as building `<slug>:<id>`, and their enquiries show the project in admin and Telegram. The site loads the project named in the address before starting (`src/boot.ts`); opening another project reloads the page.

## Outside walls

From outside, every floor is rebuilt from its outline (`src/plan/facade.ts`): the plan is rasterised at 10 cm, closed, and its outline walked into solid wall, wall with a window (sill, glass, frames, mullions) or a glazed balcony front (parapet, glass, posts). Traced wall pieces are used only inside, so corners, window openings and balconies stay clean.

## Real map under the хотхон (off)

Switched off for now: the 3D ground is the courtyard drawn from the site plan. `?map=esri` in the address or the build variable `VITE_MAP_PROVIDER=esri|google` brings the satellite photo back.

The 3D ground is a satellite photo of the real site (`location` of the project in `src/content/site.ts`, now 47°55'12.7"N 106°57'50.9"E), turned so its north matches the site's `northAngle`. Two layers: a sharp one over ~600 m around the site and a softer one to ~3 km. The stand-in grey neighbour blocks and road are hidden while it is on. If the photos can't load, the plain green ground comes back. Visitors can switch it off in Settings ("Бодит газрын зураг").

| Provider | How to turn on | Tiles per 3D visit | Free each month |
|---|---|---|---|
| Esri (default) | nothing (preview); for production add `VITE_ESRI_KEY` from a free ArcGIS Location Platform account | 52 without key, 13 with key | 2 million tiles with key |
| Google | `VITE_GOOGLE_MAPS_KEY` (Map Tiles API enabled, billing on, key restricted to your domain) and `VITE_MAP_PROVIDER=google` | 52 | 100,000 tiles |

These are **build variables**: set them in Cloudflare → Workers → apartment3d → Settings → Build → Variables (not as Worker secrets), then redeploy. To compare on the live site add `?map=esri`, `?map=google` or `?map=off` before the `#`. The provider's credit line is shown at the bottom-right of the 3D view, as their terms require.

## Deploy (Cloudflare Workers)

The site is static and deploys as a Cloudflare Worker with static assets (`wrangler.jsonc`).

- **Automatic** (recommended): in the Cloudflare dashboard, Workers & Pages → Create → import the `apartment3d` GitHub repo. Build command `npm run build`, deploy command `npx wrangler deploy`. Every push to `main` then goes live.
- **Manual**: `npx wrangler login` once, then `npm run deploy`.

### Publishing a building for visitors

Imports are saved in your own browser only. To show a building to everyone: on the import page click **Download building JSON**, put the file in `src/data/published/`, commit and push. The first file there (by name) becomes the default building on the site; the sample stays available as a switch.

## Bookings and admin (`#/admin`)

The site has a small backend (`worker/index.ts`, a Cloudflare Worker with a D1 database, created automatically on the first deploy):

- **Book a viewing** on any apartment sends a real request (name, phone, message). Spam protection: hidden honeypot field and max 5 requests per 10 minutes per visitor.
- **Admin page** at `/#/admin` (password protected):
  - **Requests**: every booking with phone (tap to call), link to the apartment, status (new → contacted → viewing booked → signed / lost), notes, CSV export.
  - **Apartments**: status and price per m² (or a fixed total) for every apartment, per building and floor, with bulk actions. Changes show on the site immediately.
  - **Setup**: checks the database, admin password and Telegram.
- Optional **Telegram** message for every new request.

Setup (once), in Cloudflare → Workers & Pages → apartment3d → Settings → Variables and Secrets, add as *Secret*:

| Name | Value |
|---|---|
| `ADMIN_PASSWORD` | password for the admin page (required) |
| `TELEGRAM_BOT_TOKEN` | token from @BotFather (optional) |
| `TELEGRAM_CHAT_ID` | chat id of the group that gets requests (optional) |

Local development with the backend: put `ADMIN_PASSWORD=...` in `.dev.vars`, then `npm run dev:api` (builds the site and runs the Worker with a local database on http://localhost:8787). With plain `npm run dev` there is no backend and the sample statuses are shown.

## Хотхон (multi-building complex)

The site opens on the whole complex: tap a building (in 3D, in the list or on the mini map in the corner) to explore it; the rest of the complex stays visible around it. The sample complex follows the site scheme: buildings 1–4 are stepped (two 16 × 14 m sections each), 5 and 6 are 28 × 14 m blocks, and area 7 is the shared courtyard.

A complex is a `ComplexSpec` (`src/plan/types.ts`): buildings with their own plan, number of floors and position on the site, plus the courtyard area. `src/data/sample.ts` shows how to build one, including `mergePlans` for stepped buildings made of sections. A published JSON can be a single building or a complex.

## Links and QR codes for brochures

Every view has its own link: `#/b/3` (building 3), `#/b/3/floor/7`, `#/b/3/unit/703`, `#/b/3/unit/703/room/<id>` (older `#/unit/703` links open the first building); the address bar follows along, so any view can be shared.

`#/qr` (link at the bottom of the floor list) makes printable cards: the 2D plan with the apartment highlighted, its rooms and areas, and a QR code that opens that apartment in 3D. Choose one card per apartment or per floor, pick floors, optionally show prices, then **Print** (two cards per A4 page) or download each QR as SVG/PNG for the designer.

## Import a floor plan (`#/import`)

The main way to get a real building in. Open the "Import plan" link in the viewer or `http://localhost:5173/#/import`.

1. **Upload** a plan image (PNG/JPG). Clean CAD-style plans work best: dark walls, blue windows, orange door swings. Walls, windows, doors and enclosed spaces are detected in about a second.
2. **Scale** is estimated from the door sizes (assumes ~0.85 m doors). For exact numbers use **Measure** (M) on a dimension you know.
3. **Close gap** (G): where an apartment opens straight onto the corridor without a door in the drawing, drag a line across the opening; the space splits into its own room.
4. **Apartments**: add apartments, then with **Assign** (A) click rooms to put them in the active apartment. Unassigned rooms are common area (corridor, stairs).
5. **Select** (V) a room to rename it, change its type (living, bedroom, kitchen, bath, hall…), or mark it as not a room.
6. Set the building name, number of floors and price per m², then **Open in 3D viewer**. Every floor uses this plan as the typical floor.

Your work is kept in the browser; **Download building JSON** saves the result. Switch between the sample and your imported building at the bottom of the floor list.

How detection works (`src/import/detect.ts`): pixels are classified by colour; walls are found as stacked runs of dark pixels with the dominant stroke thickness; windows and doors are connected components of blue/orange; rooms are flood-filled free space bounded by walls, windows, door swings and your gap lines. `npx tsx scripts/run-detect.ts plan.png out.json` runs it from the command line.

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
  plan/
    types.ts       generic building model: walls, windows, rooms, apartments (meters)
    geometry.ts    plan -> merged 3D meshes (walls, sills, glass, slab)
  import/
    detect.ts      image -> walls / windows / doors / rooms
    session.ts     import state, room edits, conversion to a building
    ImportPage.tsx the import UI
  data/
    building.ts    active building (sample or imported), floors, units, status, prices
    sample.ts      sample building expressed in the generic model
    unitTypes.ts   sample unit layouts (used by the sample and the tracer)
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
- [x] Auto-import: detect walls, windows, doors and rooms from a plan image
- [ ] Per-floor plans (different layouts on different floors)
- [ ] PDF upload, angled walls, door leaves and stairs in 3D (floor plans + building plan)
- [ ] Non-rectangular rooms (polygons), balconies, wall thickness from plans
- [ ] Load buildings from JSON / an admin page so sales staff can update status and prices
- [x] Real solar position for Ulaanbaatar (47.9° N) with seasons, sunrise/sunset and north direction
- [ ] Real window views per floor (drone photos at each height)
- [ ] Finish packages and furniture options with prices
- [x] Facade styles, window frames, balconies
- [x] Deep links and printable QR brochure cards
- [x] Multi-building complex (хотхон) with site view and mini map
- [ ] Landscaping of the courtyard: playground, fountain, parking, trees
- [x] Booking requests, admin page for statuses and prices, Telegram notifications
- [ ] Mortgage calculator, sales analytics
- [x] Mongolian / English language switch (Mongolian default)
- [x] Faster first load: 3D engine loads after the page; lighter settings on phones
- [x] Automatic furniture for imported rooms; warm lights inside at night

## 360° photo tours of model houses

- Panoramas live in `public/tours/<tour-id>/` (2:1 equirectangular JPEGs; progressive, ~100–200 KB at 2048×1024, use 6–8K originals when the developer has them, saved at about 4096×2048).
- Each tour is described in `src/content/tours.ts`: rooms, starting direction (`startU`), arrows (`hotspots`, placed by pixel position in the panorama: `u = x / width`, `v = y / height`), the dot on the overview picture (`plan`) and the floor logo size (`nadir`, degrees).
- `slots` lists the apartment letters the model house shows. Every apartment of that type then gets a "360° фото аялал" button in its panel. Leave it empty until the type is confirmed.
- Address: `#/p/<project>/tour/<tour>[/<room>]`. The viewer (`src/tour/`) is a separate lazy chunk with plain three.js: drag / arrow keys to look, wheel or pinch to zoom, fades between rooms and preloads the rooms you can walk to.
- The project page shows the tours in a "Загвар байрыг 360°-аар үзэх" section.

## Rendered 360° tours (Blender)

For apartment types without a model house, `tools/render/room.py` builds a room from the real floor plan in Blender (walls, floor-to-ceiling windows, oak floor, sky and sun, Poly Haven furniture) and renders a 360° panorama with Cycles.

- Install: `pip install bpy` (Blender as a Python module). Furniture: Poly Haven glTF models unpacked under `FURN` (textures shrunk to 2K).
- Run: `python3 tools/render/room.py out.png 2048 128 pano` (or `photo` for a normal picture). About 16 min per 2048 px panorama on 2 CPU cores; a few minutes with an NVIDIA GPU.
- Put the JPEG in `public/tours/<tour>/` and add the tour in `src/content/tours.ts` with the apartment letters in `slots`.
- The first one: type E living room (`render-e`), so every E apartment shows the 360° button.

### Render kit for more apartment types

`tools/render/kit.py` holds everything shared (materials, appliances, furniture, the shell built from the plan, cameras,
the RENDER_ALL_360 script). Each apartment type is one short script: `unit_A.py` ("Graphite & Oak") and `unit_B.py`
("Warm Japandi"). `python3 tools/render/unit_A.py out.png 1024 12 living` renders a quick test of one room;
`python3 tools/render/unit_A.py x.png 0 1 photo "A.blend"` packs the file for the Mac. When the Mac's `tour` folder comes
back, `python3 tools/render/tour_data.py render-a` prints the scenes for `src/content/tours.ts`.
