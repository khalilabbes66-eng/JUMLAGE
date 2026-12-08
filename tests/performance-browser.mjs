import { chromium } from 'playwright';

const [origin, ...paths] = process.argv.slice(2);
if (!origin || paths.length === 0) throw new Error('Supply a base URL and one or more page paths.');

const browser = await chromium.launch();
try {
  for (const width of [1440, 390]) {
    for (const path of paths) {
      // A fresh browsing context keeps the browser cache out of each comparison.
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      try {
        await context.addInitScript(() => {
          window.webVitals = { lcp: 0, cls: 0 };
          new PerformanceObserver(entries => {
            for (const entry of entries.getEntries()) window.webVitals.lcp = entry.startTime;
          }).observe({ type: 'largest-contentful-paint', buffered: true });
          new PerformanceObserver(entries => {
            let sessionStart = 0;
            let previous = 0;
            let score = 0;
            for (const entry of entries.getEntries()) {
              if (entry.hadRecentInput) continue;
              if (!previous || entry.startTime - previous > 1000 || entry.startTime - sessionStart > 5000) {
                sessionStart = entry.startTime;
                score = 0;
              }
              previous = entry.startTime;
              score += entry.value;
              window.webVitals.cls = Math.max(window.webVitals.cls, score);
            }
          }).observe({ type: 'layout-shift', buffered: true });
        });
        const page = await context.newPage();
        const response = await page.goto(new URL(path, origin).href, { waitUntil: 'load', timeout: 45000 });
        await page.evaluate(() => document.fonts.ready);
        // Let the browser deliver paint and layout observer entries after load.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const metrics = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const images = [...document.querySelectorAll('main img')].filter(image => image.complete && image.naturalWidth);
          const imageSources = new Set(images.map(image => image.currentSrc));
          return {
            ttfbMs: Math.round(nav.finalResponseHeadersStart || nav.responseStart),
            responseMs: Math.round(nav.responseEnd),
            loadMs: Math.round(nav.loadEventEnd),
            lcpMs: Math.round(window.webVitals.lcp),
            cls: Number(window.webVitals.cls.toFixed(4)),
            documentBytes: nav.encodedBodySize,
            images: performance.getEntriesByType('resource')
              .filter(entry => imageSources.has(entry.name))
              .map(entry => ({ ms: Math.round(entry.duration), bytes: entry.encodedBodySize })),
          };
        });
        console.log(JSON.stringify({ path, width, status: response.status(), cache: response.headers()['x-vercel-cache'], ...metrics }));
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
