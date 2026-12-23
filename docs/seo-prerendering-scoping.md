# SEO and share previews: server rendering or prerendering — scoping note

Status: for decision. No work started. Written 2026-12-29.

## The problem
wehome.ma is a client-rendered single-page app (Vite + React, served as static files by Vercel; every URL is rewritten to `index.html`).
Listing data comes from the CRM's public API (`crm.wehome.ma/api/v1/...`) after the page loads.

- A visitor sees the right tab title and listing name, because the page sets them in the browser (`pageMeta.ts`, `displayTitle.ts`).
- A program that does not run JavaScript sees only the generic `index.html` ("WeHome - Agence Immobilière Hybride au Maroc"). That is
  what WhatsApp, Facebook, LinkedIn and X read to build a link preview. Google does run JavaScript, but indexes JavaScript pages later and less reliably.
- So today: a shared listing link shows the generic site card, not the listing; and search results for listing pages depend on Google's second pass.

## Options

| | What it is | What it fixes | Rough effort* | Running cost | Main risk |
|---|---|---|---|---|---|
| **A. Do nothing more** | Add `sitemap.xml`, `canonical`, JSON-LD in the browser | Google discovery only | 0.5 day | none | Share previews stay generic |
| **B. Crawler HTML at the edge** | A Vercel function for `/bien/:id` (and city pages) that returns `index.html` with the listing's title, description, photo and JSON-LD injected in `<head>`; visitors still get the normal app | Share previews and Google, for listing pages | 1–2 days | A small function call per crawler request; negligible | Must serve the same content to crawlers and visitors; one more thing to keep in step with the API |
| **C. Prerender at build** | A build step that fetches the published listings and writes one static HTML file per listing and key page | Share previews and Google, fastest pages | 2–4 days | Build time grows with the catalogue (152 listings today: minutes) | Pages are stale until the next build: needs a deploy hook fired when the CRM publishes or edits a listing |
| **D. Move the site to Next.js (SSR/ISR)** | Same stack as the CRM; pages rendered on the server and cached | Everything, including filters and city pages; one stack to maintain | 2–4 weeks | Server rendering usage on Vercel | Largest change: router (wouter), translations (fr/en/zh), the PWA service worker and every page must be migrated and re-tested |

\* Estimates by feel for one developer, not measured; refine before committing.

## What each option needs from the CRM
- A, B, C read the existing public listing API. B and C need the listing's title, city, quartier, price, main photo and description, which it already serves.
- C also needs a trigger (Vercel deploy hook) when a listing is published, edited or archived, otherwise previews show old data.
- None needs a database change.

## Recommendation
Do **B** first: it fixes the visible problem (listing links shared on WhatsApp) in one or two days without touching the app, and add the sitemap from A with it.
Keep **D** as the direction if organic search becomes a main acquisition channel, since it removes the duplicated rendering path; decide after B has run for a month and the share and search numbers are known.

## Open questions for the decision
1. Is organic search or WhatsApp sharing the larger channel today? (decides B versus D)
2. Which pages need crawler HTML besides listings: city and quartier pages, agent profiles, `/network`?
3. Arabic and Chinese pages: should they be indexed, or French only for now?
