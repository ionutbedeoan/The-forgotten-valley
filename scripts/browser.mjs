import { chromium } from 'playwright';
import { createRequire } from 'node:module';
export const url = process.env.VALLEY_URL || 'http://127.0.0.1:5173';
export async function openValley(width = 1366, height = 768, quality = 'low', trackMemory = false) {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-gpu', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(90000);
  const errors = [];
  if (trackMemory) await page.addInitScript({ path: createRequire(import.meta.url).resolve('webgl-memory') });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.type() + ' ' + m.text());
  });
  await page.addInitScript(
    (q) =>
      localStorage.setItem(
        'forgotten-valley.settings.v1',
        JSON.stringify({ quality: q, light: 'day', sound: false }),
      ),
    quality,
  );
  try {
    await page.goto(url + '/?review=1');
    await page.waitForFunction(() => window.valleyReview?.stats().loaded);
    await page.evaluate(() => document.fonts.ready);
    await frames(page, 4);
    return { browser, page, errors };
  } catch (e) {
    await browser.close();
    throw new Error(String(e) + ' ' + errors.join('\n'));
  }
}
export async function frames(page, count) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        function tick() {
          if (--n <= 0) resolve();
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }),
    count,
  );
}
