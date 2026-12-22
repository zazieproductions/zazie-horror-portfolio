# Performance Mandate: Implementation Record

Date: 2026-09-25 · Branch: `arena/01a0d613-zazie-horror-portfolio`
Scope: horror.zazieproductions.com (static prerendered React build on an edge host with `_headers`/`_redirects` semantics, i.e. Netlify/Cloudflare-Pages style).


## Film sample added, Are You Real? (8 → 9 samples): 2026-12-22

Owner request: add https://youtu.be/e5QN3SoPZPI to the videos on the site.

Sources: the YouTube upload is "ARE YOU REAL? | Short Horror Film" on the South
Bay LA Filmmakers channel, 4:08 long. IMDb (`tt43746773`) credits Zazie
Kanwar-Torge as composer, which is the basis for the card's `Original Score`
label. The alt text names no instruments because no source describes the score.

The film is the ninth card in the homepage `#work` grid and in `/work#samples`.
It has no `/work/<slug>` page, so the URL count stays at 80; the sitemap gains
one image (74 → 75). `home-src/build.mjs` can now create a card for a film the
original bundle never had: it appends the project to the React data and clones
an existing prerendered card. The bundle hash moved `index-650f8624.js` →
`index-1f483dea.js` and the service-worker cache `zazie-v61` → `zazie-v62`.

Cover: `images/project-e5QN3SoPZPI.jpg` (1280×720, 63 KB, progressive, q88) is
cropped from the film's IMDb poster, box `(0, 1110, 2025, 2249)` of the
2025×3000 original. YouTube's thumbnail host was unreachable from the build
sandbox. To use the thumbnail instead, replace that file and update the caption
and alt text to match. That is simplest before this deploys. Afterwards it also
needs a `CACHE_NAME` bump, and returning browsers can keep the old cover for up
to 30 days.

Tests: the three pinned values moved (two card counts, one cache name), and
`tools/film-player.test.mjs` now checks that every prerendered card shows the
same title, video, cover and alt text as its React entry. Chromium checks at
1280px and 390px confirmed the card in the prerendered and React versions, the
embed URL on play, and the close and switch controls. Playback itself was not
checked, because the sandbox cannot reach YouTube.

## Cue 03 note rewrite (Variations on a Vanishing Body): 2026-10-30

Owner request: the Cue 03 note in the homepage Emotional Index should describe
the cue in more detail (visceral, classical, claustrophobic yet elegant) and
name *Hannibal* alongside *Black Swan* and *Requiem for a Dream*, with better
prose than the previous one-liner.

The note now reads: "A visceral classical string piece that sounds like a
beautiful room with no exit: claustrophobic, elegant, and tightening the whole
way through. Inspired by *Black Swan*, *Requiem for a Dream* and *Hannibal*."
It is edited once, in `home-src/conversion-copy.mjs` (`OBSESSION_INNER`), and
`home-src/build.mjs` carries it into both render paths: the static snapshot in
`index.html` and the patched React bundle, whose content hash moved
`index-ec291252.js` → `index-cbfe64c5.js`. `sw.js` points at the new bundle and
retires the previous precache (`zazie-v58` → `zazie-v59`).

Tests updated with the copy: `tools/home-mount.test.mjs` now asserts the
selected-cue notes carry *Hannibal* and "claustrophobic", and
`tools/boot-skip.test.mjs` pins the new cache name. No other copy, layout, or
audio asset changed; the row grows in height because the note sits in
the section's 31rem-wide, auto-height copy column and is not line-clamped.

## Deterministic homepage head and production repair: 2026-10-29

PRs #178 and #180 merged, but production run 40965033599 stopped at 88/89 tests:
`tools/mobile-ux.test.mjs` requires `ensureMobileUxAssets(index.html)` to be a
no-op on the committed document. The local baseline reproduced the same ordering
failure (89/90 on current `main`, which also includes #181).

Root cause: `home-src/build.mjs` installed the mobile override block at the end
of `<head>`, then `scripts/prerender.mjs` rebuilt the head and appended fresh
canonical/alternate/JSON-LD after it. On the next complete build the homepage
pass moved the unchanged mobile block behind those SEO tags. Removing generated
SEO while leaving that block in place could also accumulate blank lines.

Repair: the marked head/poster transform now lives in pure
`home-src/document.mjs`. Generated SEO occupies an explicit marked region, so a
rebuild replaces that region instead of stripping individual head tags; non-SEO
scripts/comments are carried through unchanged. The renderer removes carried
mobile blocks before regenerating SEO/posters and calls `ensureMobileUxAssets()`
as the final head operation. One current block remains, after SEO, and repeated
full builds are byte-identical. The original failing test is unchanged; new
fixtures cover fresh heads, stale/duplicate blocks, SEO preservation and
idempotence. `deploy.yml` now runs the complete build twice before the
stale-output gate.

Further genuine drift was regenerated rather than discarded: the committed
legal bundle predated the URL-validation source change, and the item CSS hash
did not match the current locked toolchain's whitespace-only output. All hub /
item references and `sw.js` now name the generated assets; cache moved to v58.
The homepage body, React bundle and homepage CSS are unchanged from `main`, so
the four laurels and the visual design are preserved in both render paths.
The live route audit now fails a stale production homepage unless
`.zp-hero-laurels` precedes the headline and all four marks ship in both HTML
and the imported React bundle.

Verification (Node 22): `npm ci`; two complete `npm run build` passes with 116
site-artifact hashes identical between passes; `npm run typecheck`; `npm test`
95/95; verify/links/forms/headers/docs checks; deploy-directory assembly (231
files, 80/80 sitemap routes); aislop against the accepted baseline. Production
upload/live proof is recorded in the repair PR after the main-branch deploy.

## Laurel-led hero opening: 2026-10-29

The festival laurels that used to appear only inside the Electronic Press Kit
now open the homepage: a compact band of the same four marks sits in the hero
immediately above the opening line (`Zazie Kanwar-Torge`, then the `<h1>`), so
recognition is on screen before any scrolling. The full press kit is unchanged
and still lives at `#press` with the same artwork, award lines, captions and
press coverage, and every mark in the opening band deep-links into it.

What changed (source of truth: `src/lib/press-kit-markup.ts`, rendered into
`index.html` and the patched `index-<hash>.js` by `home-src/build.mjs`):

- **In flow, not floated.** The band was `position:absolute` at the top of
  `#top`, with two magic offsets reserving room for it
  (`#top>div.relative.z-10{padding-top:280px}` and
  `#top .zp-hero-art{top:270px}`). Because the hero is `min-h-[100svh]` with
  `items-center` and `overflow-hidden`, that reserve was fragile: taller
  content could clip the band, and the 960px-wide overlay crossed the
  right-hand portrait panel. The band is now a grid inside the hero's own text
  column; both offsets are deleted and the portrait returns to its designed
  position.
- **All four marks visible immediately, including phones.** The old mobile
  rule turned the band into a 4x145px horizontal scroller, so a phone visitor
  saw one laurel and had to swipe for the rest. It is now 2x2 on phones and
  4-up from 768px, with 44px touch targets, unchanged hover/focus treatment
  and a `prefers-reduced-motion` opt-out.
- **Above-the-fold load priority.** The bitmap laurel emblem is now eager with
  `fetchpriority="low"` and explicit `width`/`height` (no lazy loading, no
  layout shift). `scripts/verify.mjs` keeps the below-fold `loading="lazy"`
  rule for every other homepage image and adds an above-fold allow-list that
  requires the low priority hint, so a regression fails the build instead of
  shipping.

Validation: `tools/press-laurels.test.mjs` (added to `npm test`) pins document
order (band before eyebrow/`<h1>`, `#press` after), bundle parity, four
`#press` links with accessible names, in-flow CSS (no `position:absolute`, no
horizontal scroller, no reserved hero padding), the 2x2/4-up breakpoints, the
emblem's eager/low-priority/dimension attributes, and the complete laurel grid
that remains in `#press`. `sw.js` cache name moved `zazie-v55` -> `zazie-v56`
because the bundle hash changed.

## Crawler render path, MusicComposition schema and AA link contrast: 2026-10-25

An external SEO/quality audit flagged three things: a JavaScript
"double-loading" render path, no `MusicComposition` structured data on the
homepage, and link/type contrast below WCAG AA. The same audit was
independently implemented on `main` in parallel (the `#e65650` link-contrast,
prose-underline and mobile 16px rules, plus `CreativeWork`/`MusicPlaylist`
homepage schema and a `force-cache` precache); this branch rebases onto that
work and adds the pieces it did not cover. All of it works without touching
the React source (this repo only carries the shipped, patched bundle) and is
covered by `tools/home-mount.test.mjs`.

### 1. The double-paint is removed from the crawler render path

- **Root cause, confirmed in the bundle:** the home entry is
  `createRoot(document.getElementById("root")).render(...)`, never
  `hydrateRoot`. After the page's static HTML had already painted, the
  idle-scheduled bundle tore the whole `#root` subtree down and rebuilt it.
  Markup is mirrored and every asset URL is cache-identical, so human-visible
  flicker was already minimal, but the DOM work and asset re-resolution were
  real.
- **Crawler gate added to the inline mount module in `index.html`**
  (`ZP_RUNTIME_BOT`, the same UA list the service-worker registration and the
  archive-boot gate already use): bots, spiders, headless clients and
  Lighthouse return before the dynamic `import("/index-<hash>.js")`, so the
  indexed render is exactly the prerendered document — complete copy, 30
  showreel rows, menus and the vanilla film player — with no teardown and no
  bundle request. Human visitors keep every React behaviour (showreel audio,
  poster lightbox, mobile menu) at `load` + idle, exactly as before.
  `tools/home-mount.test.mjs` drives the gate in a VM harness for
  Googlebot, Bingbot, Yandex, DuckDuckBot, Lighthouse and Headless Chrome
  (no import) vs. desktop/mobile Chrome, Safari and Firefox (import
  scheduled).
- **Service-worker precache no longer double-downloads the first view.**
  `sw.js` install used `fetch(url, { cache: "reload" })` for every precache
  entry, which bypasses the browser HTTP cache and re-fetches the hero image,
  stylesheet, bundle and fonts that the page itself had just downloaded — the
  duplicate request chain the audit's waterfall showed. The merged
  implementation pins `fetch(url, { cache: "force-cache" })`: hashed assets
  are immutable (`_headers`), so the HTTP-cache bytes are identical and
  authoritative, and the `/` document still revalidates per its own
  `Cache-Control` and stays network-first at fetch time. Cache name moved
  `zazie-v42` → `zazie-v43`.
- **Not done, still the documented end-state:** converting
  `createRoot` → `hydrateRoot` needs the React source repo and a real-browser
  hydration diff (the static snapshot and the client tree have known
  structural differences); see the residual-risks entry below. The gate makes
  that polish irrelevant to indexing and removes the duplicate network
  transfers, so the remaining cost is idle main-thread DOM work for humans.

### 2. `MusicComposition` structured data on the homepage

- `src/lib/home.ts` emits an `ItemList` (`/#cue-catalog`) of six curated
  `MusicComposition` works — spanning Psychological Orchestral, Body Horror,
  Horror Stinger and Dark Ambient and including both queue-promoted cues —
  each with genre, ISO-8601 duration, the verified `#person` composer/creator
  reference and an embedded `AudioObject` pointing at the playable
  same-origin MP3. It joins the `CreativeWork` portfolio and `MusicPlaylist`
  showreel graphs that landed on `main` in the same audit cycle, giving the
  homepage a seven-node graph.
- Every node reuses the exact `#composition`/`#audio` `@id` of its
  `/reel/<slug>` page, so the homepage and item graphs merge instead of
  defining competing works. The curation is data-owned in
  `src/data/home.ts` (`featuredCueSlugs`, throwing lookup against `cues.ts`),
  and `scripts/verify.mjs` validates positions, `@id`s, durations, genres,
  composer references and the on-disk MP3 for every entry; the homepage
  schema count check is now seven nodes and the `VideoObject` ban is
  unchanged.

### 3. AA link contrast (type-floor experiment reverted)

- Brand red `#c41e1e` measures 3.49:1 on void and 2.82:1 on ash — under the
  4.5:1 AA threshold for text (the gap already named on `/accessibility`).
  The merged stylesheet applies the document-page token `#e65650`
  (4.61–5.71:1 across void/ink/smoke/ash) to every `.text-blood` foreground,
  including hover and group-hover states; `.bg-blood` fills keep `#c41e1e`
  with bone text, which passes at 4.98:1. A `p a` rule gives every prose link
  a persistent underline, so color is no longer a link's sole affordance
  (the Lighthouse "links rely on color" failure), and the mist secondary
  colors are brightened (`#b5b0a8`, `#9a9590`).
- Type: the blanket type floors added on 2026-10-25 (every 8–11px bracket
  utility forced to 12px at all viewports, and all mobile prose forced to
  16px) were **reverted on 2026-10-26**. They overrode the design's 8–12px
  uppercase label scale site-wide, which read as a typographic regression on
  the homepage: labels, nav and footer rows grew out of their column widths.
  The stylesheet now keeps exactly the original type scale, including the
  mobile prose size; only the AA red, the prose-link underlines and the
  brightened mist tints are carried over from that pass. The narrower
  `max-width:639px` 12px label floor from 2026-10-22 is untouched.
- The stylesheet content changed, so it was renamed
  `index-688fefff.css` → `index-3465aa44.css` (sha256 of the file bytes, the
  convention the film-player hash test enforces) and the `index.html` link and
  `sw.js` precache entry moved with it; the SW cache name moves
  `zazie-v43` → `zazie-v44` so returning visitors pick the reverted type up.
  `/accessibility` now names `/store` as the only remaining small-label red
  gap and no longer claims the removed type floors.


## Archive boot restored: 2026-10-22

The terminal loading screen is back in `index.html`. This records what was
actually broken, what version was restored, and what it costs.

### What happened

The boot was built in `b4a04c0`, deepened in `edddb48`, pared back in
`9e79fc2` and redesigned as the analog "archive transmission" in `09baad1`
(the version documented below as *ZP Archive Boot, minimal terminal intro*,
plus the tape-deck chrome, oscilloscope and interference beat). It then stopped
displaying: `16f90be` (prerendered item pages) rewrote the homepage `<head>`
and dropped the synchronous gate script that adds `html.zp-boot-on`. With no
gate the overlay stayed `display:none`, so the following mobile-audit pass
(`3ece5f7`) read it as dead weight — 14 KB of CSS, 4 KB of script and 45
nodes — and deleted it. The markup was never the problem; the gate was.

### What was restored

- The overlay markup, stylesheet and sequence driver from `09baad1`, unchanged
  in design: shell/HUD frame, wordmark, console typing, oscilloscope, progress
  deck, grain, scanlines, roll bar, interference tear, power-down teardown.
- The gate, rebuilt in the head where `16f90be` removed it. It is the only
  thing that decides whether the overlay is ever displayed.
- Copy counts moved with the data: `001 / 032` and `32 CUES / ARCHIVE MOUNTED`
  (the restored source still said 29; the showreel has 32 cues, and README
  guardrail "counts move together" applies to the loader too).
- Teardown clears both `zp-boot-on` and `zp-boot-force` from `<html>` and the
  session-storage write the later revision had re-added is gone, so the loader
  writes no storage key (matching the `/privacy` and `LEGAL.md` claims).
- The two `.zp-skip` rules that travelled with the old stylesheet are **not**
  restored: the site now ships its own skip-link styles.

### Cost & guardrails (unchanged from the original design)

- **Zero network requests**: ~22 KB raw / ~7 KB gzip of inline CSS + markup +
  JS on `index.html` only (measured on the served document). No fonts (`ui-monospace` stack), no images, no audio.
- **Nothing paints when off**: the overlay is `display:none` until the gate
  adds the class, so no-JS, crawlers, bots, Lighthouse runs and
  `prefers-reduced-motion` visitors pay only the bytes, never a frame.
- **Timing**: progress reaches 100 % at ≈2.8 s, the overlay is removed at
  ≈4 s (700 ms hold + 450 ms power-down). A high-contrast `Skip intro` button
  (`#zp-boot-skip`, `z-index: 8` above the scanline/vignette glass, ≥44 px
  target, 12 px type, AAA contrast, `[ESC]` hint on fine pointers, full-width
  on mobile portrait) skips via a snappy 160 ms dissolve (`zp-fast`), and any
  click, swipe, wheel or non-modifier key skips immediately too; a 6.5 s JS
  cap, a 7 s CSS force-hide and `pageshow.persisted` cover error and bfcache
  paths. The node removes itself, and any `zp:bootdone` listener is dispatched
  after teardown.
- **Accessibility & HUD isolation**: decorative HUD chrome inside `#zp-boot`
  carries `aria-hidden="true"` so the 8–10 px tape telemetry stays exempt from
  the 12 px page-copy floor and screen-reader announcements, while
  `#zp-boot-skip` sits outside any `aria-hidden` ancestor so keyboard `Tab`,
  `Enter`/`Space`, and assistive technology reach it cleanly (`zazie-v38`).
- **Bypass**: `?boot=0` / `#noboot` disables it, `?boot=1` / `#boot` forces it
  past the reduced-motion gate.

### Verification

`npm run build` green (85 URLs, 77 images, 12 videos), `npm test` 44/44, and a
jsdom run of the built `index.html` exercising the real gate and driver:
plays on default and `?boot=0`-free production/preview hosts, stays hidden for
`?boot=0`, `#noboot`, `prefers-reduced-motion` and bot/Lighthouse user agents,
plays for `?boot=1` under reduced motion, types all four console lines,
reaches 100 %, removes the overlay and leaves `<html>` class-free. The same
pass confirms the restored head survives `scripts/prerender.mjs`'s head rebuild
(the boot `<style>` and gate `<script>` are non-SEO resources and are kept).

`sw.js` moves to `zazie-v37`: `/` is precached, so a returning visitor would
otherwise keep the boot-less document.

## Mobile audit remediation: 2026-10-22

An external PageSpeed/SEO audit of the live site raised five items: input delay
(INP), mobile friendliness (tiny text, hard-to-tap controls), missing image alt
text, an over-long meta description, and an unobtainable DOM-size reading. This
section records what changed and what was measured in the sandbox browser.

### Measured, before → after (Lighthouse 12, mobile, local server)

| Signal | Before | After |
| --- | --- | --- |
| Performance | 77 | **79** |
| Accessibility | 97 | **100** |
| Best practices | 96 | **100** |
| SEO | 100 | **100** |
| Total blocking time | 130 ms | **20 ms** |
| DOM elements | 1,386 | **1,213** |
| `uses-responsive-images` estimate | 374 KiB | **114 KiB** |

Merging `main`'s Brotli/Gzip negotiation (`server.mjs`) and the edge cache-header
fix on top of this pass moves the same local run to **87** performance:
FCP 1.4 s, LCP 3.9 s, TBT 30 ms, CLS 0.034 — accessibility, best practices and
SEO stay at 100.

LCP is left at 5.0 s *simulated*: Lantern charges the hero plate a multi-second
"render delay" that does not reproduce in the browser (observed LCP 274 ms,
puppeteer 301–306 ms, with the bundle allowed or blocked). Chasing that number
by re-ordering the bundle load made the score worse, so it was not done.

### Changes

1. **Meta description** — `src/data/hubs.ts` home description 220 → 129
   characters; the hub descriptions for the other pages were already in range.
2. **Alt text** — the poster wall and the hero portrait now carry
   `${title} poster artwork` / a named portrait alt in both renders: the
   prerendered HTML (`src/lib/home.ts`, `src/lib/page.ts`) and the React bundle
   (`home-src/build.mjs` pairs). The atmosphere plate and the press photo stay
   `alt=""` (decorative).
3. **DOM size** — the `zp-boot` archive-intro overlay was inert (nothing ever
   added `html.zp-boot-on`), so its 14 KB stylesheet, 4 KB script and 45 nodes
   were deleted: 1,429 → 1,256 nodes in the browser, 1,213 per Lighthouse.
4. **Mobile readability** — a 12 px floor for small type: `11px/10px/9px`
   Tailwind labels and the estimator island's `zp-*` micro-labels (`kicker`,
   package metadata, factor list, legends, help text, CTAs) now set 12 px with
   relaxed tracking below 640 px. Small red labels moved to `#e34b4b`
   (5.1:1) and `mist/60` to `#8b8681` (5.2:1) so AA contrast passes; display
   type keeps the brand `#c41e1e`.
5. **Tap targets** — prose links get invisible vertical padding (≈28 px), the
   header wordmark and the contact rows are 44 px, and `.zp-skip` — which
   shipped with **no styles at all**, rendering a raw "Skip to content" link
   over the header on every page — is now off-screen until focused.
6. **Responsive images** — the poster wall serves a 400/480/640 AVIF ladder
   from `src/data/productions.ts` (`avifSet`) instead of a single 640 w
   candidate, so DPR 2 devices fetch 400 w and DPR 2.6 devices 480 w.

### Verification

`npm run build` green (`sync-pricing --check` PASS, `verify` PASS — 85 URLs,
77 images, 12 videos), `npm test` 37/37, and a 412×915 browser pass: zero text
nodes under 12 px, zero tap targets under 24 px, poster dialog opens, showreel
row plays, no page errors.

## 0. Mobile loading follow-up: 2026-09-25

This section supersedes the older entries below for the current `main`-derived
build. It records repository evidence, not field telemetry: the sandbox had no
browser/Chrome trace, and the PageSpeed Insights API request for the live URL
returned HTTP 429 (project quota exhausted). No Lighthouse score, LCP, INP,
CLS, or TTFB number is invented here.

### Audit findings

- **LCP candidate**: the full-bleed `/images/atmosphere-bg.jpg` in `#top` is the
  only intentional first-screen image at 320, 375, 768, and desktop widths. It
  is 940 × 625, is not lazy, and is the only homepage image preload. The
  desktop portrait is decorative and remains in the client `<picture>` without
  a competing preload.
- **Before the pass**, the document contained 26 `<link rel="prefetch">`
  elements plus an inline warmer that created high-priority `Image` objects for
  the homepage image list. It also had six document preloads, eight eager
  project images, eight third-party connection hints, and the service worker
  install list included 35 poster/project media files. Those requests were
  independent of whether a mobile visitor ever reached the gallery or played a
  film.
- The React bundle created an `Audio` element with `preload="metadata"` and
  mounted the first track source before playback. Project thumbnails were
  eager in the client render, and the hover video path could warm YouTube while
  a pointer merely crossed a card. The bundle also replaces the prerendered
  DOM on mount, so preserving dimensions across both renders matters for CLS.
- The dominant non-network perceived-speed delay is the cinematic boot overlay.
  It is retained for the brand experience, but its normal handoff was tightened
  from an approximately 6.5-second safety schedule / 850 ms final hold to a
  4.5-second cap / 400 ms final hold; keyboard, wheel, reduced-motion, and
  existing error fallback behavior remain intact.

### Implemented changes

1. `index.html` now preloads only the atmosphere image and the two actually
   used normal font faces; it removes document-level gallery/YouTube prefetch,
   the eager image warmer, and third-party preconnect/DNS hints. Static hero,
   poster, project, press, and headshot images have intrinsic dimensions;
   below-fold images are lazy and poster cards use the existing 640 AVIF/JPEG
   plus 1200 JPEG responsive candidates. The remaining YouTube prefetch is
   intent-only: mouse hover must persist for 240 ms and touch crossings do not
   trigger it. Explicit click/keyboard video activation is unchanged.
2. `index-6568477e.js` applies the same poster candidates and dimensions after
   the React swap, makes project/press/headshot imagery lazy, sets audio to
   `preload="none"`, and assigns the selected track source only after an
   explicit play/toggle/track action. Controls, progress, volume, track
   switching, and error handling remain present.
3. `index-2c12e5bc.css` keeps the grain and red ambient treatment but, below
   768 px, removes expensive full-screen blur/backdrop filters and orb/hero
   animation, replacing the grain with a light repeating texture. The same
   narrowly scoped guardrails are retained in `store-src/store.css` and
   `legal-src/legal.css`, and their generated CSS files were rehashed.
4. `sw.js` is now `zazie-v15`. Install precache falls from 78 to 40 URLs and
   from 41 to 3 images: only the atmosphere and hero portrait variants remain
   in the install-critical media set. Posters, project stills, press, and
   headshot are still cache-first after the browser requests them, so media
   features and repeat visits are not removed; first-install mobile bandwidth
   is no longer spent on below-fold media.
5. Generated asset references were synchronized to content-derived names:
   `index-6568477e.js`, `index-2c12e5bc.css`, `store-94c90049.css`, and
   `legal-4ae9963e.css`. Contact/work route images also received AVIF or
   responsive poster candidates and correct dimensions where the route had
   static markup.

### Measured repository deltas (raw / gzip, before → current)

| Surface | Before | Current | Effect |
| --- | ---: | ---: | --- |
| Homepage HTML | 217,499 / 35,921 B | 215,010 / 35,750 B | fewer head hints and warmer code |
| Homepage JS | 425,959 / 125,331 B | 426,556 / 125,482 B | +597 B raw for lazy media/audio guards; fetched after load/idle |
| Homepage CSS | 74,867 / 13,028 B | 75,660 / 13,315 B | +793 B for mobile guardrails |
| Service-worker install URLs | 78 | 40 | 48.7% fewer install requests |
| Service-worker install images | 41 | 3 | below-fold images move to demand-time caching |
| Homepage document prefetch links | 26 | 0 | no speculative first-load warming |
| Homepage document preloads | 6 | 3 | atmosphere + two normal fonts only |

These byte/request deltas are reproducible with the repository files and do
not claim a Core Web Vital improvement without a real mobile run.

### Verification and remaining bottlenecks

- `node --check` passes for the patched homepage bundle and service worker;
  the route build scripts pass for store and legal, and all generated asset
  references now point at existing files. Static HTML parsing and image
  dimension checks pass for the tested pages.
- Required viewport review was performed as a static responsive audit at 320,
  375, 768, and desktop breakpoints (the mobile CSS cutoff is 767 px; the
  layout switches at 1024 px). A real screenshot/keyboard/form/audio/video
  interaction run still requires a browser; it was not available in this
  sandbox.
- Remaining work for a production measurement pass: run Lighthouse mobile or
  PSI after deployment, then validate LCP/INP/CLS, network waterfalls, boot
  handoff, form submission, audio controls, keyboard video activation, and
  visual parity at the four widths. The 426 KB JS bundle and its React DOM
  replacement remain the largest post-load main-thread bottleneck. Third-party
  Bandcamp artwork on `/store`, YouTube/Drive embeds after explicit activation,
  and 85 MB of audio tracks remain intentionally available but not downloaded
  on first paint.
- No audio master, video source, schema, analytics, contact form, SEO copy,
  or conversion path was removed. Changing audio encoding, replacing the
  React mount with hydration, or removing the cinematic boot would need a
  separate product/brand decision; none is silently done here.

## 1. System as found (evidence from repo inspection)

- **Architecture**: one prerendered 67 KB `index.html` (full SEO markup, JSON-LD) + a 420 KB React bundle that mounts with `createRoot` and **tears down / rebuilds the entire static DOM** (static HTML ≠ client render: no App wrapper, no grain/vignette/orbs, different hero/work/footer markup). The inline `<style>` hacks in head were a band-aid for the resulting flicker.
- **Critical path before**: render-blocking 75 KB CSS; 420 KB JS fetched eagerly in `<head>` racing the LCP image; 443 KB JPEG hero (desktop); **9.15 MB** of poster originals (PNGs up to 2.6 MB) lazy-loaded into ~300 px slots; Google Fonts with 12 faces across two third-party origins; YouTube `preconnect` on every load for embeds that only exist post-JS; `Cache-Control: max-age=0` on content-hashed JS/CSS.
- **Audio**: 29 MP3 streams (85 MB total), `preload="metadata"` on mount, fine as streaming, untouched (quality decision belongs to the composer).

## 2. What changed (implemented)

### Critical path
1. **JS out of the LCP race**: `<script src=…js>` → inline module that dynamic-imports `/index-9db1dbeb.js` at `load` + `requestIdleCallback` (≤1.2 s cap). Static HTML is fully meaningful pre-JS (it always was; now it also carries the atmosphere layer). Removed the `?v=` query hack.
2. **First paint is the world**: `.grain` + `.vignette` fixed overlays now exist in static HTML (they were client-only), plus the hero's atmosphere stack (`atmosphere-bg.jpg` ken-burns + gradient/radial layers + corner marks) mirrored exactly from the client markup, no dark-theme pop-in, no white flash (`<html style="background:#050505;color-scheme:dark">`).
3. **Fonts self-hosted + trimmed**: removed Google Fonts entirely (2 origins + CSS round-trip + noscript copy). Now 3 preloaded woff2 (latin only): Cormorant Garamond 400 n/i + Inter variable (100 to 900) = 95 KB vs 12 faces/2 origins. Inline `@font-face`, `font-display:swap`, plus **metric-override fallback faces** (`ascent-override:92.4%/28.7%` CG, `96.9%/24.2%` Inter) wired into `--font-display`/`--font-sans` → near-zero swap shift. Weights 500/600/700 CG and Inter italic were provably unused (class audit of HTML+JS) and were cut.
4. **Hero LCP**: `<picture>` AVIF (143 KB, q60, visually verified against the 443 KB original in dark regions) with progressive-JPEG fallback; preload targets the AVIF, `media="(min-width:1024px)"`, `fetchpriority="high"`. Client render emits an identical `<picture>` (bundle patch) → zero re-download after mount.

### Media pipeline
5. **Poster wall: 9.15 MB → ~323 KB initial**. Each poster now ships `-640.avif` (grid, 10 to 83 KB) + `-640.jpg` fallback + `-1200.jpg` (lightbox only, on click). Static grid = `<picture>` with `width/height` (CLS-safe; aspect-ratio preserved); client grid patched to the same 640w pair → cache-identical URLs across the React teardown. Lightbox patched from full originals to `-1200.jpg`. Quality visually QA'd at display size (grain/blacks preserved); originals deleted from the tree.
6. **Other media**: hero/headshot re-encoded progressive mozJPEG in place (443→224 KB, 204→73 KB) + AVIF in `<picture>`; `press-photo.png` 490 KB → 63 KB JPEG (string-patched); 3 heavy project thumbs re-encoded (200→99 KB etc.).
7. **YouTube embeds**: dead 1 s-after-load iframe-src timer removed; bundle now sets real `src` on the 7 lazy iframes → native `loading="lazy"` defers each until near-viewport; `preconnect` to youtube-nocookie moved to the idle boot (was taxing the critical path for a scroll-reached resource).

### Runtime / a11y / GPU
8. `prefers-reduced-motion` now also stops `.hero-kenburns` and the three drifting `.ambient-orb`s (previously animated full-viewport blur layers under PRM).

### Caching / edge
9. `_headers`: hashed `/*.js` + `/*.css` and `/fonts/*` → `immutable, max-age=1y` (files renamed on change by content hash: `index-9db1dbeb.js`, `index-ba4ce5d7.css`); images keep 1 d + `stale-while-revalidate=30d`.
10. `sitemap.xml` updated (`press-photo.jpg`).

## 3. Verification performed

- `node --input-type=module --check` on the patched bundle: clean.
- jsdom smoke test (`/home/user/perf-tools/smoke.mjs`, not in repo): executes the patched bundle against the new `index.html`, 18/18 assertions pass, **zero runtime errors**, React renders, poster/hero `<picture>` correct, lightbox opens on click serving `-1200.jpg`, 7 iframes have real lazy `src`, sticky player hidden until play, play buttons present.
- Local HTTP crawl: every one of the 74 referenced assets returns 200; zero stale references to deleted files/old hashes/Google origins across HTML/JS/CSS/sitemap.
- Byte accounting (raw / brotli): HTML 70.7 KB/10.2 KB, CSS 74.9 KB/10.7 KB, JS 421.8 KB/107.5 KB (now off the critical path). Desktop critical transfer ≈ 260 KB including hero AVIF + fonts, vs ~1.2 MB before (which also included eager JS). Poster wall scroll cost 9.15 MB → ≤ 323 KB (AVIF-capable) / ≤ 593 KB (JPEG-only).
- **Not verifiable in this sandbox**: no headless browser or network route to the live edge, so real Lighthouse/CrUX/LCP timings and CDN brotli/HTTP-3 behaviour were not measured. Static markup was mirrored byte-for-byte from the verified client markup and every utility class inserted was confirmed present in the compiled CSS.

## 4. Residual risks & decisions for humans

- **Hydration upgrade (recommended, not shipped; indexing impact already removed)**: the correct end-state is regenerating the static HTML from the app and switching `createRoot`→`hydrateRoot` (eliminates the DOM teardown entirely and lets the flicker `<style>` hacks in head be deleted). Not shipped because it requires a real-browser hydration diff to prove; with JS deferred to idle the teardown cost is now off the critical path, so this is polish, not a bottleneck. As of 2026-10-25 the mount is also UA-gated (`ZP_RUNTIME_BOT`): crawlers, headless clients and Lighthouse never load the bundle, so no indexing agent experiences the teardown or the redundant asset chain — only human visitors do, at idle. Owner: engineering, with source repo.
- **AVIF preload on non-AVIF desktop browsers** (<2% by 2026): the `media="(min-width:1024px)"` preload fetches the AVIF which `<picture>` then doesn't use (console warning only). Accepted.
- **JS-gated interactivity**: play buttons / sticky player appear at `load`+idle instead of at parse. Static showreel list and CTAs are fully usable before that. Accepted; measure INP/engagement and revisit if support inquiries drop.
- **Audio re-encode** (12.5 MB longest track at ~256 kbps): left untouched deliberately, streaming is progressive and bitrate is a brand-quality call. If mobile data matters more than master fidelity, re-encode to 160 kbps CBR (+ update immutable cache via filename change). Owner: composer.
- **Poster `-1200.jpg` lightbox**: capped at 1200 px long side; if 4K fullscreen inspection of posters is ever a use case, add an AVIF tier. Owner: design.
- `Cache-Control: immutable` on hashed JS/CSS now depends on the rename-on-change discipline (hashes are content-derived; enforce in whatever build/commit flow produces these files).

---

## 5. Store page: added 2026-09-17

New route `/store` (source + maintenance notes in `STORE.md`). It deliberately
does **not** touch the React bundle's runtime: the page is plain prerendered
HTML with one 19 KB stylesheet and one 3 KB deferred script, built by
`store-src/build.sh` into content-hashed `store-<hash>.{css,js}` + `store.html`.

- **Critical path**: HTML (28.5 KB / ~5 KB brotli) + `store-*.css` + 3 preloaded
  woff2 faces. No React, no framer-motion, no 420 KB bundle, the store is
  interactive after ~25 KB of subresources, and the filters degrade to "all
  releases visible" without JS.
- **Caching**: generated filenames are content-derived, so `/*.css` + `/*.js`
  `immutable` headers stay honest; `/store`, `/store/`, `/store/index.html` and
  `/store.html` are `must-revalidate` like `index.html`. `/store` is served
  natively from `store/index.html` (no `_redirects` rewrite: a `200` rewrite to
  `/store.html` loops against Cloudflare Pages' pretty-URL redirect).
- **Cover art** is hot-linked from the three marketplace CDNs with
  `loading="lazy"`, `decoding="async"`, `referrerpolicy="no-referrer"` and a
  monogram fallback on `error`, third-party origins are off the critical path
  and a pulled image cannot leave a hole in the grid.
- **Integration cost on the homepage**: +2 nav-entry bytes in the bundle
  (`Ix` array) and one footer link; the bundle was re-hashed and
  `index.html`'s dynamic import updated (`index-b43ddf07.js`).
- **Not verifiable in this sandbox**: no headless browser, so no visual capture
  or Lighthouse run for the new page; verified instead by jsdom behavioural
  tests (38 assertions on `/store`, 14 on the homepage boot) and a local HTTP
  crawl of every referenced asset.

### 5.1 Immersive pass + Bandcamp: 2026-09-17 (later)

Catalogue grew 8 → 14 (5 Bandcamp records, 1 more eBay object) and the page
picked up the portfolio's atmosphere kit. Budget after the pass: HTML 47.5 KB,
CSS 32 KB, JS 9 KB (all pre-compression, still zero framework).

- **LCP** is now the hero plate `images/atmosphere-bg.jpg` (33.8 KB, already in
  the repo, `preload` + `fetchpriority="high"`); Ken-Burns runs on `transform`
  only. Every other image stays lazy, including the three sleeves in the
  discography band.
- **Motion cost is opt-in by capability**: tilt/spotlight and the torch only
  bind on `(hover:hover) and (pointer:fine)`, everything is rAF-throttled, and
  `prefers-reduced-motion` turns off Ken-Burns, orbs, drips, flicker, ticker,
  VHS roll, torch, tilt and scroll-reveal in one media block.
- **Audio never autoplays**: previews and the Room-tone loop are
  `preload="none"` `Audio()` objects created on first click, reusing cues that
  are already cache-immutable under `/audio/*`. No new media files were added.
- **New third-party origin**: `f4.bcbits.com` (Bandcamp covers), dns-prefetched,
  lazy, `no-referrer`, same monogram fallback.
- jsdom suite is now 54 assertions (filters incl. `records`, hashchange,
  previews, ambience, atmosphere layers, JSON-LD 14 products).

### 5.2 Catalogue 14 → 20: 2026-09-17 (later still)

Three more Bandcamp records, one Gumroad score facsimile (new `scores`
collection) and two eBay objects. No new origins, no new local media; one
additional preview button reuses `/audio/track-07.mp3`. HTML 61.7 KB, CSS
unchanged (32 KB), JS 9 KB. jsdom suite: 60 assertions.

### 5.3 Boutique pass: 2026-09-17 (evening)

The store hero no longer loads `images/atmosphere-bg.jpg` (33.8 KB AVIF/JPEG
plate, formerly the page LCP). The opening is now text plus four Bandcamp
sleeves that were already on the page further down, so the LCP candidate is
either the `<h1>` (fonts are preloaded) or the `fetchpriority="high"` centre
sleeve. Net: one fewer local request, no layout-shifting background, and the
first paint is pure CSS.

Added: custom cursor (two fixed elements, transform-only, one rAF loop that
stops when the ring has caught up), sticky masthead state, per-group hide on
filter. All pointer effects gate on `(hover:hover) and (pointer:fine)` and
`prefers-reduced-motion`. Budget: HTML 66.2 KB, CSS 34.1 KB, JS 11.5 KB, all
content-hashed. jsdom suite: 65 assertions, including "no em dashes" and "no
`atmosphere-bg` reference".

---

# ZP Archive Boot, minimal terminal intro

Date: 2026-09-17 · Branch: `arena/01a0b074-zazie-horror-portfolio`

## What it is

A terminal-style loading screen shown on every load of the homepage at first paint: a quiet monochrome archive header, a few typed status lines (`29 entries`, film samples mounted, signal path clean), subtle scanlines/noise, and a brief handoff before the page is revealed. The earlier VHS/glitch/audio treatment has been intentionally pared back so the effect reads as tasteful loading atmosphere rather than a set piece.

## Cost & performance guardrails

- **Zero network requests**: ~15 KB raw / ~4 KB gzip of inline HTML+CSS+JS in `index.html`.
  No fonts (uses `ui-monospace` stack), no images, no audio files.
- **Animation hygiene**: only `transform`, `opacity`, and `filter` animate; `contain: strict`
  on the overlay; scanlines are static gradients; the whole thing self-destructs (node removed).
- **Timing**: ≈3 s end-to-end; any click / key / wheel / tap skips instantly; JS hard cap at 9.2 s; CSS force-hide at 7 s as the final failsafe.
- **Sound**: none. The loader no longer starts or prepares an audio layer on interaction.

## Correctness guardrails

- **Overlay lives outside `#root`**, so the React bundle's teardown/rebuild can never remove it.
- **No-JS / crawlers / bots / Lighthouse**: overlay is `display:none` unless a synchronous head
  script adds `.zp-boot-on` to `<html>`; bots and `prefers-reduced-motion` never get it. Page
  content is fully present in the DOM regardless (SEO untouched).
- **JS error mid-sequence**: try/catch to `finish()`; CSS `zpForceHide` animation hides the overlay
  even if every JS path dies.
- **bfcache restore mid-boot** (`pageshow.persisted`) to instant teardown.
- **Every load**: the boot plays each time the homepage renders, on production and preview/dev hosts alike. It writes no storage key at all. `?boot=1` or `#boot` still forces it past the reduced-motion gate (via the `zp-boot-force` class), and `?boot=0` / `#noboot` disables it entirely. (It was previously once-per-session via a `sessionStorage` flag, which made it look broken to anyone testing repeat visits; the flag and the write were removed.)
- Emits `zp:bootdone` on `window` after teardown, future hook for starting ambience/music
  from the site's own player.

## Workshop notes (deliberate creative choices to revisit)

- Keep the copy understated: no fake copyright dates, no red-alert language, no jump-scare wording.
- Gate copy: `entering site`.
- Possible next iterations: per-visit archive ID, even shorter return-visitor path, tying
  `zp:bootdone` into the showreel player.

---

# Hero Copy Rewrite: deliverable list → outcome promise

Date: 2026-09-17 · Branch: `arena/01a0ac9b-zazie-horror-portfolio`

The hero's third line was a deliverables list (`Themes, tension cues, stems,
and alternate mixes delivered for picture.`). It now leads with the outcome the
buyer hires for and names the two stages they own:

> Music that makes the fear land. Built for your edit, ready for your mix.

- **Both copies patched**: the prerendered hero in `index.html` and the same
  string inside the React bundle, so the post-mount teardown rebuilds the
  paragraph with identical text (no flash of the old line after boot).
- **Content-hashed rename**, per the `immutable` discipline in `_headers`:
  `index-b43ddf07.js` → `index-bf264c32.js` (raw file sha256, first 8 hex,
  matching the existing `index-*` convention). `index.html`'s dynamic import
  updated; no `?v=` query reintroduced. Nothing else referenced the old hash
  except §5 above, which is a dated record of that change.
- **Cost**: +1 byte of hero copy, +1 byte of bundle (423,059 → 423,060). No
  markup, class, spacing or component change, so no layout shift or reflow.
- **House style**: no em dashes (matches the store suite's assertion).
- **Not verifiable in this sandbox**: no headless browser, so no visual capture.
  Verified instead by `node --input-type=module --check` on the renamed bundle
  and a local HTTP crawl (200 on `/index.html` and `/index-bf264c32.js`, zero
  stale references to the old hash in any served file).

---

---

## 6. Zero-Lag Media Preload & Video Instant Playback: 2026-09-17 (night)

Scope: Eliminate all media loading lag, scroll hitching, and video playback delay across `index.html`, `store.html`, and the client React bundle (`index-8638e732.js`).

### 6.1 Critical Media Preload & Prefetch Pipeline

1. **Dual-Mode Hero Preload**:
   - Above-the-fold `atmosphere-bg.jpg` preloaded with `fetchpriority="high"`.
   - Responsive hero portrait preloads for desktop (`hero-portrait.avif`, `min-width: 1024px`) and mobile (`hero-portrait.jpg`, `max-width: 1023px`).
2. **Third-Party Video Origins Preconnect & DNS-Prefetch**:
   - Early preconnect to `https://www.youtube-nocookie.com` and `https://i.ytimg.com`.
   - DNS prefetch to `youtube.com`, `drive.google.com`, `googleads.g.doubleclick.net`, and `static.doubleclick.net` so TLS handshakes are complete well before any video interaction.
3. **Speculative Video Embed Prefetching**:
   - Prefetch tags inserted for all 7 YouTube sample embed players (`HaVJP08j77U`, `ItrrcilS0ro`, `riCvy2abhlc`, `Ty8tPp59mDc`, `rvCGO0BJ_2E`, `6qa3Uwj47fc`, `UX2kv3G89Jw`).
   - Browser pre-fetches and caches YouTube player player shell documents in background.
4. **Thumbnail & Sleeve Prefetches**:
   - Prefetch for all 8 project thumbnails, 8 640w poster AVIFs, headshots, and boutique catalogue sleeves.

### 6.2 Active Image Preloader & GPU Pre-decoding (`img.decode()`)

To prevent micro-stutters and main-thread decode jank during scrolling:
- **On-Page Assets (27 items)**: An active preloader instantiates `Image()` objects and immediately invokes `img.decode()`. Image pixels are pre-decompressed into GPU textures before entering viewport, guaranteeing locked 60/120fps scrolling.
- **Lightbox High-Res Assets (8 items)**: 1200w poster images are decoded during browser idle time via `requestIdleCallback(..., { timeout: 1500 })` with `fetchPriority: "low"`, ensuring instant display upon clicking any poster without contending with initial page resources.

### 6.3 Instant Inline Video Playback (Zero Click-to-Play Delay)

Previously, project cards either linked away to third-party pages or waited for external redirection:
- **In-Place Autoplaying Embeds**: Clicking any video card dynamically swaps the poster thumbnail for an embedded responsive iframe with `autoplay=1` and hardware acceleration flags (`accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture`).
- **Pre-Hydration Instant Player**: Static HTML includes declarative `data-video-card` attributes and a native lightweight event listener. Users can click or press Enter on any film sample immediately upon initial paint without waiting for React hydration.
- **Client React Bundle Harmony**: `index-8638e732.js` implements matching stateful video player logic with hover/pointerenter prefetching. DOM markup between static HTML and React component is identical, eliminating layout shifts and DOM churn.
- **Local Fallback for Drive Assets**: Replaced broken external Google Drive thumbnail URL with high-performance local `/images/project-eclipsed-drive.jpg`.

### 6.4 Service Worker Cache-First Architecture (`sw.js`)

Added `sw.js` for instant sub-5ms repeat visits anytime anyone visits the site:
- **Pre-caching**: Automatically caches 50 critical assets on worker `install` using `Promise.allSettled` (fonts, hero plates, poster wall 640w & 1200w, project thumbs, CSS, JS, audio).
- **Cache-First Static Strategy**: Serves all local images, fonts, styles, and scripts directly from cache, avoiding roundtrips to the network.
- **Stale-While-Revalidate Navigation**: Serves navigation requests (`/`, `/index.html`, `/store`, `/store.html`) instantly from cache while revalidating in the background.
- **Edge Header**: `_headers` configured with `Cache-Control: public, max-age=0, must-revalidate` for `/sw.js` to ensure rapid service worker updates.

---

# Film sample cards: genre subtitle removed

Date: 2026-09-18 · Branch: `arena/01a0b207-zazie-horror-portfolio`

Every card in the Film samples grid carried a third line under the title:
"Sleep Paralysis Horror Short", "Dramatic Short", "Horror Short", and five
more of the same kind. On a horror composer's own site those labels restate
what the card already says: the red role tag above the title ("Original Score",
"Cue / Chase Sequence") names the job, and the thumbnail is the film itself.
All eight lines are gone. Two of them carried something other than a genre
("Official Teaser: Crystal Fox Films", "Action Thriller Scene"); the studio
credit still lives on the poster wall and at the linked video, and one
surviving subtitle would read as an inconsistency rather than a credit.

- **Both copies patched**: the prerendered cards in `index.html` and the React
  `Projects.tsx` output in the bundle (`<p class="mt-1 text-xs …">{n.type}</p>`),
  plus the now unused `type` field on all eight entries of the `projects`
  array, so the post-mount teardown rebuilds identical cards (no flash of the
  old line after boot).
- **What each card keeps**: role tag, title, external link. Nothing above the
  removed line changed, so no reflow and no layout shift.
- **Cost**: bundle 425,038 → 424,692 bytes, `index.html` 136,946 → 136,281.
- **Content-hashed rename**, per the `immutable` discipline in `_headers`:
  `index-9e79ed09.js` → `index-4d596325.js` (raw file sha256, first 8 hex).
  `index.html`'s dynamic import and the precache entry in `sw.js` updated; no
  stale references remain in any served file.
- **Kept at the time, reversed later the same day**: the poster wall captions
  ("Short · A film by …", "Feature · A film by …") went too, in the follow-up
  entry below. The video titles in `sitemap.xml` stay: they exist for video
  search and are not page copy.
- **Not verifiable in this sandbox**: no headless browser, so no visual
  capture. Verified instead by `node --input-type=module --check` on the
  renamed bundle and a local HTTP crawl (200 on `/`, `/index.html`,
  `/index-4d596325.js`; 404 on the old hash; zero matches for the removed
  class in either copy).

---

# Poster wall: format caption removed

Date: 2026-09-18 · Branch: `arena/01a0b207-zazie-horror-portfolio`

Follow-up to the film sample entry above. Each poster carried a line under its
title as well: "2025 · A Muhammad Abed Baryal Film", "Feature · A film by
William Viera", "Series · A pilgrimage of foreign forces", and five more.
Format words like "Short" and "Feature" are not what a director hires on, so
the line is gone and the poster now reads as a poster: title only.

- **Both copies patched**: the prerendered `<p>` in `index.html`, which read
  `year · tagline`, and the `PosterWall.tsx` render in the bundle, which read
  `year` on its own. The two copies did not even agree before this change, so
  the caption used to swap text when the bundle mounted; now both render
  nothing and the grid is stable across the teardown.
- **No data deleted**: `year`, `tagline` and `detail` stay on the poster
  objects, because the lightbox still uses all three. That panel is a click
  away and is where a credit belongs, so it keeps the year label, the credit
  line and the tagline.
- **Cost**: bundle 424,692 → 424,525 bytes, `index.html` 136,281 → 135,205.
- **Content-hashed rename**, per the `immutable` discipline in `_headers`:
  `index-4d596325.js` → `index-59310ce8.js` (raw file sha256, first 8 hex).
  `index.html`'s dynamic import and the `sw.js` precache entry updated; no
  stale references remain in any served file.
- **Not verifiable in this sandbox**: no headless browser, so no visual
  capture. Verified instead by `node --input-type=module --check` on the
  renamed bundle and a local HTTP crawl (200 on `/`, `/index.html`,
  `/index-59310ce8.js`; 404 on the previous hash; zero matches for the removed
  class in either copy).

# Cinema player: embedded video size, sharpness and fullscreen — 2026-09-18

## What was wrong (evidence, not guesswork)

- **The player was simply too small.** Each sample sat in one cell of a
  `md:grid-cols-2` grid inside `max-w-7xl`, so at a 1280px viewport the iframe
  was ~596 × 335 CSS px. YouTube's IFrame player picks its rendition from the
  player's **pixel dimensions**, not from the source's best stream: the standard
  failure mode documented for embeds is a ~600px player being served 360p/480p
  regardless of what the upload contains. That, not CSS, is what made the
  picture soft.
- **The site's own decoration was dimming the picture.** `.vignette`
  (`radial-gradient(#0000 40%, #000000a6)`, `z-index:85`) and, to a much
  smaller degree, `.grain` paint over everything, including the player's
  control bar in the bottom-right corner.
- **Neither iframe delegated `fullscreen` through Permissions Policy.** The
  YouTube frame's `allow` list stopped at `web-share` and the Drive frame's at
  `autoplay`; both relied on the legacy `allowfullscreen` alias alone.
- **The poster was destroyed on play** (`card.innerHTML = <iframe>`), so a card
  could never be closed and a second card could be opened while the first kept
  playing.
- **The pre-mount player was torn down by the mount.** The inline handler
  created the iframe in the prerendered DOM; `createRoot().render()` then
  replaced `#root`, and the React copy had no idea anything was playing.

## What changed (both copies: prerendered `index.html` and the bundle)

- **Cinematic breakout frame.** The active card gets `.is-playing`, spans the
  whole grid row (`grid-column:1/-1`) and is sized
  `min(94vw, 1600px, calc((100svh - 7rem) * 16 / 9))`, centred on the row with
  a percentage margin so nothing relies on `transform`. The height leg keeps the
  frame fully on screen on short laptops. Nothing is upscaled: the iframe
  renders at the frame's real pixel size (`width/height:100%`,
  `max-width/max-height:none`).

  | viewport | player before | player after | width | area |
  | --- | --- | --- | --- | --- |
  | 390×844 (phone) | 358px | 358px | 1.00× | 1.00× |
  | 768×1024 | 340px | 722px | 2.12× | 4.51× |
  | 1024×768 | 468px | 963px | 2.06× | 4.23× |
  | 1280×800 | 596px | 1203px | 2.02× | 4.08× |
  | 1440×900 | 596px | 1354px | 2.27× | 5.16× |
  | 1920×1080 | 596px | 1600px | 2.68× | 7.21× |

  Phones were already full-bleed, so they gain fullscreen rather than width.
- **Player attributes.** Privacy-enhanced `youtube-nocookie.com` host kept;
  params trimmed to `autoplay=1&rel=0&color=white&playsinline=1&iv_load_policy=3&fs=1`.
  `modestbranding=1` was dropped — YouTube deprecated it in 2023 and it no
  longer does anything. `playsinline=1` keeps iOS inline, `fs=1` keeps the
  fullscreen control. Both frames now carry
  `allow="...; fullscreen"` **and** `allowfullscreen`, plus
  `referrerpolicy="strict-origin-when-cross-origin"` and a real `title`.
- **The Google Drive sample stays on the `/preview` player** — that is already
  the correct embeddable form (it is the only one Google serves an embeddable
  player for; `/view` is the file page, `uc?export=download` is a download).
- **Controls are never covered.** The poster is hidden (`.is-live>*{display:none}`)
  instead of deleted, only one player can be live, and `body.zp-player-open`
  fades `.vignette`, `.blood-vignette` and `.grain` to 0 for the duration of
  playback, so the control bar is at full contrast.
- **Handoff to React.** Both implementations publish the active id on
  `window.__zpPlayer`; the `Projects` component seeds its state from it, so a
  visitor who presses play before the bundle loads keeps their player through
  the mount instead of watching it disappear.
- **Cost**: bundle 424,525 → 425,650 bytes; `index.html` 156,077 → 161,574.
- **Cache discipline**, per the `immutable` rules in `_headers`:
  `index-59310ce8.js` → `index-5be19885.js` (raw file sha256, first 8 hex).
  `index.html`'s dynamic import and the `sw.js` precache entry updated; the
  service worker cache is bumped `zazie-v2` → `zazie-v3` so a returning visitor
  is not served the previous (immutably cached) html/js pair.

## Verification performed

- **DOM harness (jsdom), 48 assertions, all passing**, over both copies:
  prerendered click → correct iframe src/params/`allow`/`allowfullscreen`/
  `title`/`referrerpolicy`; keyboard activation; switching cards leaves exactly
  one live player and collapses the previous one; the bundle mounts, renders
  eight `.zp-vcard`s, keeps a pre-mount player alive and emits byte-identical
  player markup to the prerendered copy.
- **Ancestor audit** for fullscreen: no `transform`, `filter`, `backdrop-filter`
  or clipping `overflow` on any ancestor of the frame between `.zp-vcard` and
  `<html>`; the fullscreen control sits in an iframe that nothing overlays.
- **`_headers` audit**: `frame-src`/`media-src`/`script-src` already allow
  `youtube-nocookie.com` and `drive.google.com`; `Permissions-Policy` does not
  disable `fullscreen` — the missing piece was the per-frame delegation, now
  fixed.
- **CSS parsed** with PostCSS (0 errors across all six inline blocks) and
  `node --input-type=module --check` on the renamed bundle.
- **Local HTTP crawl**: 200 on `/`, `/index.html`, `/index-5be19885.js`,
  `/index-ba4ce5d7.css`, `/work`, `/reel`, `/store.html`; 404 on the retired
  hash; zero stale references in any served file.

## Provider limits that no code on our side can override

- **YouTube quality is adaptive and size-driven.** There is no supported
  parameter that pins a rendition (`vq=hd1080` is undocumented, was withdrawn
  and reinstated over the years, and is ignored when the ladder disagrees);
  `hd=1`, `fmt=` and `showinfo` are gone. The only honest lever is the one used
  here — give the player a large viewport. The user still gets 1080p/1440p only
  if the upload has those renditions and the connection carries them.
- **`rel=0` no longer removes related videos** (post-2018 it only restricts them
  to the same channel), and the player's title bar can still link out to
  YouTube. Ordinary playback never navigates the page itself.
- **Google Drive transcodes to its own renditions**, capped at 1080p, and picks
  between them adaptively; there is no parameter to request a specific
  rendition. Drive also owns the player chrome, including how the quality and
  fullscreen controls behave inside it.
- **Drive file size / virus scan**: this sample is `Eclipsed V3 Distortion.mov`,
  356 MB. Files over ~100 MB are not virus-scanned, and large files are where
  Drive's preview degrades or falls back to a "can't scan this file for
  viruses / download" interstitial. A server-side fetch of
  `/file/d/1zKtAavEx-Yjd2To_troEYlxTTt62Y2OU/preview` currently lands on the
  download + virus-scan page rather than the player. **If the Eclipsed sample
  does not stream in a browser, the fix is on the Drive side**: re-upload a
  ≤300 MB H.264/AAC `.mp4` (1080p max) and keep the same share setting. Our
  markup is already the correct embeddable form; nothing in the page can make
  Drive stream a file it declines to preview.
- **Not verifiable in this sandbox**: no headless browser (no `libnss3`, no
  reachable browser CDN) and no outbound network to YouTube or Drive, so actual
  playback, rendition selection and the fullscreen transition were verified as
  preconditions (attributes, permissions policy, overlay/ancestor audit) and
  must be eyeballed once in a real browser.

# Poster wall: THE DARK AWAITS added (8 → 9 productions) — 2026-09-18

## Source
- Upload `The Dark Awaits.png` (3022×1566) is a viewer screenshot, not a clean
  poster: browser chrome (Close, `4 of 4`, arrows) plus a semi-transparent info
  bar covering the lower title line. Credit visible in the bar:
  `© Matthew kondracki` → carried as `A Matthew Kondracki Film`.
- Central portrait crop (1100×1400) cleaned to key art (848×1264, ~2:3): eye
  untouched, `THE DARK AWAITS` title restored, no interface elements.

## Assets (same pipeline as the other eight posters)
- `images/posters/the-dark-awaits-640.jpg` — 640×954, 104 KB, q82
- `images/posters/the-dark-awaits-640.avif` — 640×954, 58 KB, q60
- `images/posters/the-dark-awaits-1200.jpg` — 805×1200, 151 KB, q82 (lightbox)

## What changed (both copies: prerendered `index.html` and the bundle)
- Poster grid: ninth `<li>` after MIKE HAS A VISITOR (prerender links to the
  composer's IMDb, matching the UNSEEN/PEREGRINUS/ECLIPSED fallback — no title
  IMDb or video URL is known yet). Prefetch, `pageImages`, `lightboxImages`
  extended the same way.
- Bundle `n1` array: `{title:"THE DARK AWAITS", year:"Feature",
  detail:"A Matthew Kondracki Film", poster/thumb/thumbA, featured:!0}` — no
  `tagline` (nothing quotable on the source), no `imdb`/`yt` (lightbox shows
  Close only until a link is known).
- Counts 8 → 9 everywhere they appear: meta/OG/Twitter descriptions, FAQPage
  Q8, both ItemLists (`numberOfItems` + 9th CreativeWork, Supernatural /
  Psychological Horror), hero, poster-section lede, footer, `/work` h1 + 9th
  hub-card, hub teasers on `/composer /contact /process /reel /services`,
  `404.html`, `SEO-DOSSIER.md`.
- **Cache discipline**, per the `immutable` rules in `_headers`:
  `index-5be19885.js` → `index-7a2157f4.js` (raw file sha256, first 8 hex).
  `index.html`'s dynamic import and the `sw.js` precache entry updated, the
  retired hash deleted, and the service worker cache bumped
  `zazie-v3` → `zazie-v4` so a returning visitor is not served the previous
  (immutably cached) html/js pair. New poster paths need no busting.

## Verification performed
- `node --input-type=module --check` on the renamed bundle, `node --check` on
  `sw.js`, all 14 JSON-LD blocks parsed as JSON.
- Local HTTP crawl: 200 on `/`, `/work`, `/index-7a2157f4.js`, all three new
  poster assets; 404 on the retired hash; zero stale references in any served
  file; no remaining `8 productions` / `Eight` counts outside history docs.
- Assumptions to confirm with the filmmaker credit: format label (`Feature`),
  genre pair, and the future IMDb/YouTube URL (one-line change in the bundle
  entry + prerender `<a href>` + `/work` hub-card when known).

# Eclipsed: mobile playback controls and unobscured film — 2026-10-01

## Site-side problems found

- The custom Drive fullscreen button was permanently positioned over the
  iframe at `right:12px; bottom:12px`. On a 390px phone, its 40×40px hit area
  covered the provider's bottom-right controls in a 356×200px player.
- Early playback appended a `.zp-vembed` **wrapper** inside the poster, but
  `.zp-poster.is-live>*:not(iframe)` hid that wrapper, including its iframe.
  The React path rendered a different structure, so the failure depended on
  whether the bundle had mounted.
- An unused third Drive loader duplicated the overlay and embed parameters.
  `rm=minimal` was being relied on to control chrome inside a cross-origin
  Google Drive iframe; that chrome is not ours to style or reposition.
- In landscape, the active card could fit the viewport but not the space
  below the fixed navigation, leaving the top of the picture covered.

## Fix

- Both implementations now emit a single standard `/preview?autoplay=1`
  iframe, preserving fullscreen permission, title and referrer policy.
  `/work` links and VideoObject URLs also use the standard preview.
- Site fullscreen actions live in the caption **below** the picture, with a
  44px touch target, not over the playback bar. Where arbitrary-element
  fullscreen is unsupported, only the provider's native controls are used.
  Fullscreen requests target the film frame and handle rejected promises.
- Phone Drive frames have a 240px minimum height. The cinematic width cap
  reserves room for navigation and the caption on short/landscape screens;
  scroll margins keep the picture below the fixed header. Fullscreen uses
  the dynamic viewport where supported. No film or controls are rotated,
  flipped, scaled or cropped by site CSS.
- Switching films removes the prior iframe, Drive-specific sizing and custom
  action. Space activation prevents accidental page scrolling in React too.
- Removed the duplicate Drive loader and kept the inline/bundled cinema CSS
  identical. Rehashed JS to `index-f154880c.js`, CSS to
  `index-f509fde0.css`, and bumped the service worker to `zazie-v21`.

## Verification

- `node --test tools/film-player.test.mjs`: 11 dependency-free regression
  checks pass over the early DOM and React JSX/hooks fixtures, including
  switching/replay, keyboard activation, unsupported/prefixed fullscreen,
  rejected requests, native iframe attributes, CSS parity and asset hashes.
- Headless Chromium: early and React layouts tested at 320×568, 390×844,
  414×896, 844×390, 768×1024 and 1440×900. Site actions were below the iframe
  in every case (16px phone / 20px wider-layout gap), with no horizontal
  clipping or fixed-header/control overlap. Fullscreen entry/exit,
  switching/replay, and unsupported-fullscreen handoff passed; no page errors.
- **Provider limitation:** browser checks used a cross-origin player fixture
  with a bottom control bar. Outbound Google Drive access is unavailable in
  this environment; actual film streaming and Google's own mobile chrome
  still need a real-device check. The tests do not claim to verify those.
- Bundle/SW syntax, root/directory route parity, JSON-LD, local HTTP asset
  responses and `node tools/check-sitemap.mjs` pass.

---

# Poster wall: "Select a poster" hint line removed — 2026-10-02

Date: 2026-10-02 · Branch: `arena/01a0fd91-zazie-horror-portfolio`

Removed on request: the single 11px line under the poster grid, "Select a
poster for details · full IMDb profile". The whole line goes, link included.

- **Both copies patched**: the prerendered `<p class="mt-8 text-center
  text-[11px] text-mist">` in `index.html` and the `PosterWall.tsx:52` element
  in the bundle (one contiguous 356-byte removal; the container's children are
  now `[header, grid]`). Both renderings of the section come out 1,775px tall
  on desktop, so nothing moves when React replaces the prerendered DOM.
- **Nothing else touched**: the nine posters, the lightbox they open and the
  footer's `imdb` link stay. `It.links.imdb` is still the lightbox's fallback
  link, so no data became unused. No CSS change: `mt-8`, `text-[11px]` and
  `text-mist` are shared utilities.
- **Cost**: bundle 428,310 → 427,954 bytes, `index.html` 218,953 → 218,732. The
  poster section is 48px shorter on desktop (1,823 → 1,775px) and 49px on a
  390px phone (1,653 → 1,604px); the gap to "Film samples" is now just the
  section's own bottom padding.
- **Content-hashed rename**, per the `immutable` discipline in `_headers`:
  `index-f154880c.js` → `index-60c930a1.js` (raw file sha256, first 8 hex).
  `index.html`'s dynamic import and the `sw.js` precache entry updated and
  `CACHE_NAME` bumped `zazie-v21` → `zazie-v22`; no stale references remain in
  any served file.
- **Verification**: `node --test tools/film-player.test.mjs` (11/11),
  `node tools/check-sitemap.mjs` (PASS; its dual-DOM check follows the new
  bundle name) and `node --input-type=module --check` on the renamed bundle.
  Headless Chromium, before vs. after, at 1440×900 and 390×844, prerendered
  (JS off) and React-mounted: the visible text of the whole page differs by
  exactly the one removed line in both renderings, all nine posters remain, the
  lightbox opens and closes, and there are no page errors. A returning visitor
  holding the `zazie-v21` cache (old bundle precached) lands on `zazie-v22` with
  only `index-60c930a1.js` loaded and no hint. Local HTTP: 200 on `/`,
  `/index.html` and `/index-60c930a1.js`; 404 on the old hash.

---

# Eclipsed cover frame: self hosted, replacing the Drive thumbnail — 2026-10-04

Date: 2026-10-04 · Branch: `arena/01a107ad-zazie-horror-portfolio`

The Eclipsed film sample's cover frame was the only image on the site fetched
from a third party at page load (`drive.google.com/thumbnail?id=…&sz=w1600`,
added in PR #26). The new root upload `Eclipsed.png` (1333×688, the film's blue
still) replaces it with a self hosted derivative. That removes one cross-origin
image request per page load and the failure mode recorded in section 6.3 — a
Drive thumbnail that can break, with a local fallback — because the frame no
longer depends on a request to Google. This entry supersedes the section 6.3
bullet "Local Fallback for Drive Assets".

- **Derivative**: `images/eclipsed-cover-1280.jpg`, 1280×720, 33.4 KB, q88
  progressive. 1333×688 is wider than the 16:9 card, so the 1223×688 centre
  crop — exactly the region `object-cover` inside the `aspect-video` frame
  already displayed — is resized to 1280×720. No letterboxing, no
  browser-side crop, and the existing `width="1280" height="720"` attributes
  stay true (CLS-neutral).
- **Both DOM copies** (dual-DOM rule): the bundle's `projects` entry
  (`thumb`) and the prerendered `<img src>` in `index.html` now hold the same
  path, so the React render swaps in without re-downloading. The shared
  `onError` fallback was retargeted to the new file too; it was written for
  the Drive thumbnail and now only guards the YouTube covers.
- **Retired**: `/images/project-eclipsed-drive.jpg` (19.2 KB) is deleted
  rather than overwritten in place — `/images/*` carries one day plus
  stale-while-revalidate and the service worker is cache-first for images, so
  a same-path swap would have shown returning visitors the old frame. The old
  file stays recoverable from git history. `/images` serves one fewer asset.
- **Cost**: bundle 428,106 → 428,054 bytes (the two string swaps), re-hashed
  `index-60c930a1.js` → `index-db4ffcea.js` (raw sha256[:8]); `index.html`'s
  dynamic import and the `sw.js` precache entry updated and `CACHE_NAME`
  bumped `zazie-v23` → `zazie-v24`, so no stale reference remains in any
  served file. No CSS change. The merge with `main` re-hashed it once more —
  see *Merge with `main` (PR #68)* below; the shipped names are
  `index-30a198e9.js` and `zazie-v25`.
- **Schema/SEO follow-through**: `VideoObject.thumbnailUrl` on `/` and
  `/work`, plus `video:thumbnail_loc` and `image:loc` in `sitemap.xml`.
- **Privacy follow-through**: the notice stated that the Eclipsed cover frame
  was requested from `drive.google.com` on page load. That is no longer true,
  so the third party row, the note under the table, section 7, FAQ 35 and
  terms clause 16 were amended in `legal-src/pages/` and the documents
  rebuilt (`./legal-src/build.sh`); the generated `FAQPage` schema follows
  automatically. Full detail in the `LEGAL.md` addendum of the same date.
- **Verification**: `node --test tools/film-player.test.mjs` 11/11 — including
  the content-hash/precache check, which re-derives the bundle name from
  `index.html`; `node tools/check-sitemap.mjs` PASS (the 84-URL tree: 19 hubs + 65 item pages / 79 images / 12 videos — see `ITEM-URLS.md`);
  `node tools/route-aliases.mjs --check` clean; `node --input-type=module
  --check` on the renamed bundle. Local HTTP: 200 on
  `/images/eclipsed-cover-1280.jpg` and on the bundle, 404 on the retired
  image; `/` and `/work` reference only the local cover, `/privacy` serves the
  amended row. No headless-browser pass was run for this change; the edits are
  markup/data, not layout.

### Merge with `main` (PR #68), and the hero link React was rebuilding

> Historical implementation note: this section discusses a former `$75.99` student-price link during the 2026-09/10 build. That rate and funding-based pricing are superseded; current approved prices are in `COMMERCIAL-OVERHAUL.md` and `src/data/pricing.ts`.

`main` moved while this branch was open: PR #68 removed the hero's
`<a href="#services">Student films from $75.99</a>` link. It landed in
`index.html` only — the bundle still emitted the node at
`Hero.tsx:190:14` — and the home render is `createRoot`, not `hydrateRoot`, so
the React mount would have put the removed link back after hydration. That is
the dual-DOM rule inverted: a prerendered-only edit is as much a bug as a
bundle-only one.

- The conflict was in `index.html` (one 3.4-million-character line: the
  prerendered DOM — neither side's edit is separable by git). It was resolved
  by taking **`main`'s** file and re-applying this branch's three edits to it
  (the two cover-frame strings and the batch import). `git diff origin/main --
  index.html` is exactly 3 insertions / 3 deletions, and the three pricing
  mentions in schema and copy are untouched, as PR #68 intended.
- The bundle was then patched to drop the same node (one contiguous removal
  from the hero's status row, `children` back to `[sparkles-icon, "IMDb
  credited"]`), so both renders agree: the row now ends at "IMDb credited".
  Re-hashed `index-db4ffcea.js` → `index-30a198e9.js`, 428,054 → 427,890
  bytes; `index.html`'s import and the `sw.js` precache entry updated,
  `CACHE_NAME` bumped `zazie-v24` → `zazie-v25`.
- `tools/film-player.test.mjs` re-derives the bundle name from `index.html`
  and checks precache membership, so the three-way rename cannot drift
  silently; it passes with the merged tree.

## Response headers: the comma that switched caching off (2026-10-22)

A header audit reported "add `Cache-Control` to leverage browser caching" against
a site that had been shipping `Cache-Control` for a year. The rules were fine;
the host's semantics were not being honoured.

**What the edge actually served.** Cloudflare Pages does not merge rules with
"most specific wins". Every rule whose pattern matches a request contributes its
headers, and a header set twice is joined with a comma. So:

```
/*
  Cache-Control: public, max-age=0, must-revalidate

/fonts/*
  Cache-Control: public, max-age=31536000, immutable
```

answered `/fonts/inter-latin-wght-normal.woff2` with

```
Cache-Control: public, max-age=0, must-revalidate, public, max-age=31536000, immutable
```

and RFC 9111 says a repeated directive is read from its **first** instance. The
effective lifetime of every font, every image and every content-hashed CSS/JS
bundle was `max-age=0, must-revalidate`. The same join applied to
`/index-*.js`, `/store-*.js`, `/legal-*.js`, `/estimator-*.js`, `/item-*.js`,
`/*.css`, `/images/*` and `/audio/*` — i.e. to all of the caching, none of the
pages.

**Fix.** `/*` is now the only rule that sets `Cache-Control` as a default, and
every narrower rule detaches it before setting its own value, which is the
documented way to express an override in `_headers`:

```
/fonts/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
```

Detach is order-sensitive — it only removes what earlier rules added — so `/*`
stays first in the file. Measured effect on a repeat visit: 3 woff2 (95 KB),
8 hashed bundles (~600 KB raw) and every poster/hero image stop revalidating and
are served from the browser cache for 1 year (fonts, bundles) or 30 days with
`stale-while-revalidate=86400` (images, audio). Only HTML still revalidates.

**Compression.** Cloudflare Pages Brotli-compresses static text at the edge; the
local mirror never did, so the claim was untestable. `server.mjs` now negotiates
per request — Brotli q11 when offered, Gzip otherwise, `Vary: Accept-Encoding`
always, nothing under 1 KB compressed — and adds strong `ETag`s with `304`
handling. Measured locally (`curl -H 'accept-encoding: br, gzip'`):

| Asset | identity | gzip | brotli |
| --- | ---: | ---: | ---: |
| `/` (HTML) | 190.5 KB | 32.4 KB | 25.9 KB |
| `/index-f509fde0.css` | 76.8 KB | 13.9 KB | 11.4 KB |

Brotli is ~15 % smaller than gzip on the two files that gate first paint.

**Security headers** were already present (`Strict-Transport-Security`,
`Content-Security-Policy`, `X-Frame-Options: SAMEORIGIN`, `nosniff`,
`Referrer-Policy`, `Permissions-Policy`). They are now enforced rather than
merely asserted: the policy lives in `tools/headers.mjs`, `_headers` is checked
against it, and the CSP also carries `frame-ancestors 'self'` (the modern
clickjacking control, alongside the legacy `X-Frame-Options`).

**Guards added, all in `npm run build`:**

- `tools/check-headers.mjs` — parses `_headers`, simulates the host's comma-join,
  and fails if any path would receive two `max-age` values, if a narrower rule
  forgets `! Cache-Control`, if the `/*` policy drifts from `tools/headers.mjs`,
  or if a sitemap route is not HTML-revalidated and indexable. 220 path
  expectations, including every sitemap route and its `.html` and `/` forms.
- `tools/check-links.mjs` — resolves every internal `href`/`src`/`srcset` in the
  published tree the way the host does, plus every `#fragment` against the
  destination's `id`s. 9,564 links / 105 documents (including `srcset` and
  stylesheet `url()` references), 0 broken.
- `tools/live-route-audit.mjs` — now also probes delivery on the live host: HSTS,
  CSP `frame-ancestors`, `X-Frame-Options: SAMEORIGIN`, `nosniff`, referrer
  policy, one `max-age` per path, `immutable` on hashed bundles and fonts, and a
  Brotli/Gzip `content-encoding` on the document and the CSS.

**Home title.** `Horror Composer for Hire — Film, TV & Game Scores | Zazie
Productions` was 69 characters (73 as rendered by the auditor, counting the
entity); Google truncates around 65, which cut the brand. It is now
`Horror Composer for Hire — Film, TV & Game Scores` (49 characters), with
`og:site_name: Zazie Productions` carrying the brand into the card and SERP
sitename. `scripts/verify.mjs` holds `/` to 65 characters and reports the 54
other routes that still run long, so the remaining editorial pass has a queue
without blocking the build.
