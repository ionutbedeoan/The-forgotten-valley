import { mkdir, writeFile } from 'node:fs/promises';
import { openValley, frames } from './browser.mjs';

const stability = process.argv.includes('--stability');
const north = !stability && process.argv.includes('--north');
const regions = process.argv.includes('--regions');
const route = regions ? [0, 11, 12, 13, 14, 15, 16] : north ? [6, 7] : [0, 1, 3];
const width = Number(process.env.WIDTH || 1366),
  height = Number(process.env.HEIGHT || 768);
const duration = stability ? 15 * 60 : 12;
const target =
  process.env.BENCH_DIR ||
  (regions ? 'evidence/campaign/performance' : north ? 'evidence/north-reach' : 'evidence/performance');
await mkdir(target, { recursive: true });
for (const quality of stability ? ['low'] : ['low', 'medium', 'ultra']) {
  const { page, browser, errors } = await openValley(width, height, quality, stability);
  try {
    await page.getByRole('button', { name: 'Enter valley', exact: true }).click();
    await page.keyboard.press('h');
    await page.evaluate(() => window.valleyReview.freeze(undefined));
    await frames(page, 60);
    const initial = await page.evaluate(() => ({
      world: window.valleyReview.stats(),
      userAgent: navigator.userAgent,
      navigation: performance.getEntriesByType('navigation')[0].toJSON(),
      heap: performance.memory?.usedJSHeapSize,
    }));
    const samples = [];
    for (let i = 0; i < (stability ? 30 : route.length); i++) {
      if (stability) {
        // Return to the same views and compare frame times and resource counts.
        await page.evaluate((n) => window.valleyReview.view(n), regions ? route[i % route.length] : i % 6);
        if (i % 5 === 0) {
          await page.keyboard.press('h');
          await page.getByRole('button', { name: 'Settings', exact: true }).click();
          await page.getByRole('button', { name: i % 10 === 0 ? 'Medium' : 'Low', exact: true }).click();
          await page.getByRole('button', { name: 'Close dialog' }).click();
          await page.keyboard.press('h');
        }
      } else await page.evaluate((n) => window.valleyReview.view(n), route[i]);
      await frames(page, north ? 120 : 6);
      const sample = await page.evaluate(
        (ms) =>
          new Promise((resolve) => {
            const values = [];
            let last = performance.now();
            const start = last;
            const tick = (now) => {
              values.push(now - last);
              last = now;
              if (now - start < ms) {
                requestAnimationFrame(tick);
                return;
              }
              const elapsed = now - start;
              values.sort((a, b) => a - b);
              const p = (n) => values[Math.min(values.length - 1, Math.floor(values.length * n))];
              resolve({
                seconds: elapsed / 1000,
                fps: (values.length * 1000) / elapsed,
                p50: p(0.5),
                p95: p(0.95),
                p99: p(0.99),
                maxFrameMs: values.at(-1),
                framesOver100Ms: values.filter((value) => value > 100).length,
                world: window.valleyReview.stats(),
                heap: performance.memory?.usedJSHeapSize,
                gpu: document
                  .querySelector('canvas')
                  .getContext('webgl2')
                  .getExtension('GMAN_webgl_memory')
                  ?.getMemoryInfo(),
              });
            };
            requestAnimationFrame(tick);
          }),
        (duration * 1000) / (stability ? 30 : 1),
      );
      samples.push(sample);
      const output = target + '/' + (stability ? 'stability' : quality + '-' + width) + '.json';
      await writeFile(
        output,
        JSON.stringify(
          { browser: browser.version(), viewport: [width, height], initial, samples, errors },
          null,
          2,
        ),
      );
      console.log(
        quality,
        sample.world.camera.id,
        sample.fps.toFixed(1),
        Math.round(sample.p95),
        sample.world.calls,
        sample.world.textures,
      );
    }
    if (errors.some((e) => /error|invalid/i.test(e))) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
