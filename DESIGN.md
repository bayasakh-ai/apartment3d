# Design

The public site (Bayasakh3D pages and every project showroom) uses one system: an architectural magazine set on drawing paper. Tokens live in `src/tokens.css`; the base rules in `src/base.css`; the pages in `src/site/site.css`; the 3D viewer maps its own variables onto the same tokens in `src/styles.css`. Staff tools (admin, editor, import, QR) keep their separate dark look (`[data-theme='tool']`).

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--color-paper` | oklch(97.5% 0.003 240) | page ground, cool drawing-paper grey (never cream) |
| `--color-paper-2` | oklch(94.5% 0.005 240) | wells: forms, the calculator, the site plan band |
| `--color-paper-3` | oklch(91% 0.007 240) | image placeholders |
| `--color-ink` | oklch(17% 0.014 260) | heads, primary buttons, the heavy rule, the ink band |
| `--color-ink-2` | oklch(30% 0.012 260) | reading text |
| `--color-muted` | oklch(47% 0.012 250) | labels, captions, field borders |
| `--color-rule` / `--color-rule-2` | 86% / 64% | hairlines between rows / under table heads |
| `--color-accent` | oklch(49% 0.130 152) | one printer's green: hover underlines, the focus ring, "available", the current step. Under 5% of any screen; never a band, never a rule |

## Type

- **Heads:** Fira Sans Extra Condensed 800, sentence case, roman, one colour. Hero `--text-display`, section `--text-section`, item `--text-title`.
- **Labels, nav, controls, tables, captions:** Fira Sans 500, sentence case, untracked. Never small caps or tracked capitals, never an eyebrow above a head.
- **Reading text, leads, statements:** Source Serif 4 (variable, optical size), 16px and up; a statement may run at `--text-display-s`. Never a serif head.
- All three faces carry Mongolian Cyrillic (Ө, Ү); any new face must too.

## Surfaces

- Radius 0 everywhere. No shadows, no glass, no gradients.
- A section opens with a 4px ink rule (`.opens`) and the head flush under it; rows part with 1px hairlines.
- Depth is a paper step (`.well`), never a raised card. One ink band (`.band.ink`) per page at most twice.
- Photographs are the product: Blender renders and 3D captures, sharp rectangles with an 8% ink inset outline and a factual caption beneath ("Type A kitchen, rendered from building 1's plans").

## Controls

- Primary: ink block, paper text, 48px. Secondary: 1px ink outline. Small: 40px.
- Selected state in segmented controls (language, settings): an ink underline, not a filled block.
- Inputs: square, 52px, 1px `--color-muted` border, 2px green focus outline.
- Every control has hover, focus-visible, active and disabled.

## Motion

State only: underline colour, a block darkening a step, a 1px press. No reveals, nothing on scroll. Reduced motion removes transitions.

## Structure

- Bayasakh3D pages (`#/`, `#/about`, `#/contact`): masthead with the wordmark, Demo project, How it works, About, Contact, and "Book a demo". Footer: the wordmark large over the links.
- Showroom (`#/p/<project>…`, `#/saved`): the project's name as the wordmark; Apartments, 360° tours, Calculator, Contact, saved apartments and "Book a viewing". Phones get a five-tab bar (Project, 3D, 360°, Saved, Contact). Footer credits Bayasakh3D.
- Sections answer short addresses: `#/how`, `#/p/<project>/apartments|tours|mortgage|contact`.
