import { mkdir, writeFile } from 'node:fs/promises';
import { openValley, frames } from './browser.mjs';

const dir = 'evidence/settlers/' + (process.argv[2] || 'final');
await mkdir(dir, { recursive: true });
const { page, browser, errors } = await openValley(1366, 768, 'medium');
const button = (name) => page.getByRole('button', { name, exact: true });
const read = () => page.evaluate(() => window.valleyReview.stats());
const snap = (name) => page.screenshot({ path: `${dir}/${name}.jpg`, quality: 92 });
const hour = (value) => page.evaluate((n) => window.valleyReview.settlementHour(n), value);

async function hold(key, axis, value, descending = false) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ([axis, value, descending]) => {
        const position = window.valleyReview.stats().visit[axis];
        return descending ? position <= value : position >= value;
      },
      [axis, value, descending],
      { timeout: 18000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}
async function look(x, y = 0) {
  await page.mouse.move(640, 414);
  await page.mouse.down();
  await page.mouse.move(640 + x, 414 + y, { steps: 7 });
  await page.mouse.up();
}
async function select(name) {
  await button('Valley map').click();
  await button(name).click();
  await frames(page, 16);
}
try {
  await button('Enter valley').click();
  await hour(9.58);
  await select('The meadow barn');
  await snap('farmyard');
  await button('Inspect The meadow barn').click();
  await button('Walk the farmyard').click();
  await hold('w', 'z', 16.95);
  await hold('a', 'x', 34.58);
  await hour(6.63);
  await hold('w', 'z', 20.86);
  await look(153, -20);
  await frames(page, 6);
  await snap('stalls');
  await look(-303, 9);
  await frames(page, 6);
  await snap('hay');
  await look(150, 11);
  await hour(9.58);
  await hold('w', 'z', 29.03);
  await look(-92, -7);
  await frames(page, 12);
  await snap('paddock');
  await page.keyboard.press('j');
  await page.getByRole('dialog', { name: 'The first settlers' }).waitFor();
  await snap('journal');
  await page.keyboard.press('Escape');
  await button('Return to strategy').click();
  await select('The watermill');
  await button('Explore on foot').click();
  await hold('w', 'x', -17.63, true);
  await frames(page, 8);
  await snap('miller');
  await button('Return to strategy').click();
  await select('Glasswater Tarn');
  await button('Explore on foot').click();
  await frames(page, 12);
  await snap('tarn-on-foot');
  await writeFile(`${dir}/capture.json`, JSON.stringify({ stats: await read(), errors }, null, 2));
  console.log(dir, errors);
  if (errors.some((error) => error.startsWith('error'))) process.exitCode = 1;
} finally {
  await browser.close();
}
