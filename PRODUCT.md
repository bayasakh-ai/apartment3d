# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, served by two separate parts of the site.

- **Developers** (construction companies in Ulaanbaatar). They sell apartments before the building exists and today sell from flat drawings, a scale model and sometimes one model apartment. They visit the Bayasakh3D page to decide whether to put a project on it.
- **Buyers** (families and individuals in Mongolia, and Mongolians living abroad buying a home at home). They visit a project's showroom, usually from a phone, a shared link or a brochure QR code, to choose an apartment, see it from the inside, work out the monthly payment and book a viewing or reserve it.

## Product Purpose

Bayasakh3D turns a developer's real floor plans into an interactive showroom: the whole complex in 3D with real Ulaanbaatar sunlight, every floor and apartment with live status and price, and photoreal 360° tours of each apartment type rendered in Blender from the same plans. Success for a developer is more qualified viewing requests and reservations; for a buyer, choosing with confidence without guessing from a drawing.

## Positioning

Built from the developer's actual plan sheets (traced or imported from images), so sizes, rooms and windows are the real ones; sunlight follows the real sun position in Ulaanbaatar; 360° tours are rendered per apartment type even when no model apartment exists. Made in Mongolian first, for Mongolian housing.

## Operating Context

- Buyers: phones first, Mongolian language, shared links, Telegram, printed brochures with QR codes, bank mortgage programmes (6% government mortgage, bank loans).
- Developers: a sales office with staff who manage statuses, prices and leads in the admin page and receive requests on Telegram.
- Renders are produced in Blender (scripts in tools/render) and rendered on the owner's iMac, Windows PC or a friend's RTX 5060.

## Capabilities and Constraints

- Site: Vite, React 19, TypeScript, three.js/R3F, Cloudflare Workers with D1. Hash routes. Deployed by pushing to main.
- Public: project showroom, 3D viewer (site, building, floor, apartment, interior with finishes and sunlight), 360° tour viewer, mortgage calculator, saved apartments, viewing requests, Mongolian and English.
- Staff: admin (leads, units, prices, projects), plan editor, image import, QR brochure page.
- Reservation and contract flow: test version only. Identity check (DAN login with liveness check) and payment by bank escrow are planned, not built. No real payment is taken.
- Undecided: pricing for developers, the real developer's name and figures, final domain.

## Brand Commitments

- Name: Bayasakh3D (product). Project showrooms carry the project's and developer's names; Bayasakh3D is credited.
- Bilingual: every text in Mongolian and English; fonts must cover Mongolian Cyrillic (Ө, Ү).
- The previous navy and gold look is retired (owner's decision, December 2026).

## Evidence on Hand

- Real: building 1 to 6 plans traced from 17 plan sheets; site location 47°55'12.7"N 106°57'50.9"E (Khan-Uul, Ulaanbaatar); 475 apartments in the sample complex; type A and type E 360° tours rendered (public/tours/render-a, render-e); model house 360 photos (public/tours/model-1); Blender scenes for A, B, C, D, E, F.
- The sample project ("Жишээ хотхон", developer "Жишээ Констракшн ХХК") is a demo with placeholder contacts. Its developer history figures are placeholders and must not be shown as fact.
- Absent: testimonials, client logos, sales results, press. Do not invent them.

## Product Principles

1. Show the real thing: real plans, real sun, real renders, real prices.
2. Every page leads to one next step: explore, choose, calculate, book or reserve.
3. Phone first; nothing to install.
4. Never claim what the system does not do yet (identity check and payment stay labelled as planned).

## Accessibility & Inclusion

Readable on low-end phones; Mongolian and English parity; 3D and 360 views always have a plain list or plan alternative for choosing an apartment.
