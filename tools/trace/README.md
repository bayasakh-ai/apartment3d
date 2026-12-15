# Tracing the developer's sales sheets into plans

The real floor plans in `src/data/real/` were traced from the developer's apartment sheets
(A–Q, 3000×2000 px JPGs: render + whole-floor plan + room table). Sheets are not stored here.

1. `register.py <ref> <sheets> <tag>`: align every sheet's floor plan onto one reference (SIFT + RANSAC).
2. `combine.py` / `combine2.py`: merge sheets of the same floor; the brightest pixel wins, so each sheet's grey highlight disappears (`combine2` also flattens the highlight on single-sheet floors).
3. `build.py cfg/<floor>.json`: walls = pairs of parallel outline lines (`pairs.py`) + hatched bands (`walls.py`); windows, door barriers, solids and one seed per room (the circled numbers) come from the config; rooms are found by watershed.
4. `check.py <tag>`: compares every room with the sheet's m² table (`tables.json`, balconies at 100%) and fits the scale.
5. `export.py cfg/<floor>.json out.json` then `finalize.py`: metres, cm rounding, stray text removed, written to `src/data/real/`.

Floor types: 1R block (building 1, mirrored for 2): floor 2 (N, P), floors 3–4 (N, O), floors 5–20 (A–F).
4R block (building 4, mirrored for 3): floor 2 (G, H, I, J, K, L, Q), floors 3–20 (G–M).
