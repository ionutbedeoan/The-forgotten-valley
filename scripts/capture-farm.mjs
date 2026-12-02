import { mkdir, writeFile } from 'node:fs/promises';
import { openValley, frames } from './browser.mjs';

const dir = 'evidence/farm-production/' + (process.argv[2] || 'final');
await mkdir(dir, { recursive: true });
const { page, browser, errors } = await openValley(1366, 768, 'medium');
const button = (name) => page.getByRole('button', { name, exact: true });
const read = () => page.evaluate(() => window.valleyReview.stats());
const advance = (n) => page.evaluate((seconds) => window.valleyReview.advanceFarm(seconds), n);
const snap = (name) => page.screenshot({ path: dir + '/' + name + '.jpg', quality: 92 });

async function hold(key, axis, target, sign) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ([axis, target, sign]) => (window.valleyReview.stats().visit[axis] - target) * sign >= 0,
      [axis, target, sign],
      { timeout: 12000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}

try {
  await button('Enter valley').click();
  await button('Farm ledger').click();
  await button('Sow Brook bed').click();
  await button('Sow Meadow bed').click();
  await button('Split a log').click();
  await button('Recover stone').click();
  await advance(24);
  await button('Survey a site').click();
  await frames(page, 8);
  await snap('survey');
  await button('Build granary').click();
  await advance(8);
  await frames(page, 6);
  await snap('construction');
  await advance(6);
  await frames(page, 8);
  await snap('fields');
  await button('Farm ledger').click();
  await button('Harvest Brook bed').click();
  await button('Harvest Meadow bed').click();
  await button('Mill grain').click();
  await advance(9);
  await button('Mill grain').click();
  await advance(9);
  await button('Store flour').click();
  await button('Sow Brook bed').click();
  await button('Sow Meadow bed').click();
  await advance(23);
  await snap('ledger');
  await button('Go to the wheat fields').click();
  const { x, z } = (await read()).farm.granary.site;
  await page.evaluate(
    ({ x, z }) =>
      window.valleyReview.pose({
        id: 'fields',
        name: 'The wheat fields',
        x: x + 0.6,
        z: z - 3.1,
        radius: 19.2,
        pitch: 0.43,
        yaw: 0.29,
        lift: 0.065,
      }),
    { x, z },
  );
  await frames(page, 8);
  await snap('granary');
  await button('Explore on foot').click();
  await hold('a', 'z', z + 3.35, 1);
  await hold('w', 'x', x + 0.12, -1);
  await page.mouse.move(660, 378);
  await page.mouse.down();
  await page.mouse.move(1001, 378, { steps: 10 });
  await page.mouse.up();
  await frames(page, 6);
  await snap('doorway');
  await hold('w', 'z', z + 0.81, -1);
  await page.mouse.move(600, 384);
  await page.mouse.down();
  await page.mouse.move(302, 339, { steps: 9 });
  await page.mouse.up();
  await frames(page, 8);
  await snap('interior');
  const interior = await read();
  await button('Return to strategy').click();
  await page.evaluate(() => window.valleyReview.freeze(undefined));
  await frames(page, 260);
  const stats = await read();
  await writeFile(
    dir + '/capture.json',
    JSON.stringify({ stats, interior: interior.visit, errors }, null, 2),
  );
  console.log({ fps: stats.fps, p95: stats.p95, calls: stats.calls, triangles: stats.triangles });
  console.log(dir, errors);
  if (errors.some((error) => error.startsWith('error'))) process.exitCode = 1;
} finally {
  await browser.close();
}
