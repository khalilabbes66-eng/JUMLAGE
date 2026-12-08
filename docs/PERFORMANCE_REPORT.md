# JUMLAGE static migration performance

Measurements were collected on 8 December 2026. The before column uses the unchanged production site, except for the previous article and image fixtures. The after column uses the static Vercel build served on loopback with Node 24.23.0. These measurements distinguish runtime dependencies and local behavior from production CDN performance. The migrated production URL was unavailable for an after measurement.

| Metric | Previous site | Static build |
| --- | ---: | ---: |
| French homepage TTFB, 390 px Chromium | 3,498 ms | 1 ms |
| French homepage page load, 390 px Chromium | 3,826 ms | 89 ms |
| French homepage LCP, 390 px Chromium | 3,824 ms | 96 ms |
| French homepage CLS, 390 px Chromium | 0.0028 | 0.0002 |
| French project TTFB, HTTP | 2,672 ms | 0.9 ms |
| French homepage Lighthouse performance | 86 | 100 |
| French homepage Lighthouse accessibility | 100 | 100 |
| French homepage Lighthouse LCP | 0.97 s | 1.11 s |
| Runtime CMS requests per homepage, project and article HTML | 1 | 0 |
| Synthetic article TTFB, HTTP median | 263 ms with a simulated 250 ms CMS delay | 1 ms |
| Synthetic cover resource loading time, mobile | 53 ms for a PNG with a simulated 40 ms image delay | 1 ms for a responsive WebP |

The browsers used fresh contexts. HTTP medians for the static artifact use five samples after an initial request. The article media fixtures differ in dimensions and format. Lighthouse mobile simulation and native Chromium timings were collected in separate runs. The first desktop browser request to the previous production homepage took 12.31 seconds to load and the mobile request took 3.83 seconds. The probe did not establish Render's start state. No service restart or keep-alive was used.

The production-shaped static browser test visited 40 public routes at 390, 768, 1024, 1440 and 1920 px and observed zero backend requests. The public data set has no approved institutional photographs yet. A synthetic publication verified HTTP 200, visible decoding of WebP images and PDF delivery, followed by withdrawal on a replacement build. The locally bundled Decap assets load only on `/admin/`.

Warm CDN TTFB, Lighthouse scores, media timing with released photographs and actual editorial deployment latency remain production acceptance checks. Replay the browser measurements with `node tests/performance-browser.mjs <origin> /fr/ /fr/projet/`. [Static architecture](STATIC_ARCHITECTURE.md)
