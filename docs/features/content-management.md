# Content management — adding work

All content is code: edit typed data, run `npm run build`, commit source +
regenerated output together. The build fails on duplicate/malformed paths,
missing titles/descriptions/media, broken relationships and sitemap URLs
without files.

| Add… | Edit | Then |
|---|---|---|
| Production | `src/data/productions.ts` (verify credits role-by-role, poster set, `updatedAt`) | Build; check `/work/<slug>` + poster wall |
| Film sample | See [Adding a film sample](#adding-a-film-sample) | Build; the homepage `#work` grid and `/work#samples` must list the same films |
| Cue | `src/data/cues.ts` + add `audio/track-NN.mp3` (slug derives from title) | Build; check `/reel/<slug>`, downloads list |
| Catalogue item | `src/data/releases.ts` (verified facts/artwork only; no invented price/stock) | Build; check `/store/<slug>` |
| Compilation | `src/data/compilations.ts` **and** the mirrored `/reel` list | Build; both lists must stay in step |
| Hub page | Its source (`store-src/` or `legal-src/`) if it has one; else the committed hub HTML + root twin together | `node tools/route-aliases.mjs` must pass |
| Document (legal/FAQ/…) | `legal-src/pages/<slug>.html` (shared chrome: `legal-src/partials/`) | Build; documents ship readable with JS off |

> [!WARNING]
> Do not add item links to the homepage or hub navigation. Discovery is
> `/` → hub → item, plus `sitemap.xml`; item pages link to hub + siblings.
> Keep the human `/sitemap` page hub-only.

## Adding a film sample

A film sample is a playable card, not a production record: it has no
`/work/<slug>` page and adds no sitemap URL.

1. Verify the credit first. The card's role label (`Original Score`) is a credit
   claim, so it needs a source such as the film's IMDb page.
2. Save a 1280×720 cover as `images/project-<youtube-id>.jpg`. `/privacy` says
   sample covers are self-hosted, so do not link YouTube's thumbnail.
3. Add an entry with `added: { role, yt }` to `FILM_SAMPLES_META` in
   `home-src/build.mjs`. The build creates the card in both homepage render
   paths. **Array order is the published order** of the homepage film grid: the
   build sorts both render paths (hydrated project array and prerendered cards)
   to match the meta array, so reordering entries reorders the page. Current
   running order starts Mike Has A Visitor, GOODBYE, BROTHER, Are You Real?.
4. Add the matching card to `#samples` in `work/index.html`.
5. Add the cover to the alt map in `scripts/sync-static-seo.mjs`, with the same
   alt text, and to the `/work` image list in `src/data/hubs.ts`. Update
   `lastmod` for `/` and `/work`.
6. Update the spelled-out sample count: `work/index.html`,
   `legal-src/pages/hire-a-composer.html`,
   `legal-src/pages/how-to-hire-a-horror-composer.html` and the tests that pin
   it. Bump `CACHE_NAME` in `sw.js`.
