import { mkdir, writeFile } from 'node:fs/promises';
import { frames, openValley } from './browser.mjs';

const dir = 'evidence/campaign/' + (process.argv[2] || 'final');
const width = Number(process.env.VALLEY_CAPTURE_WIDTH) || 1366;
const height = Number(process.env.VALLEY_CAPTURE_HEIGHT) || 768;
const quality = process.env.VALLEY_CAPTURE_QUALITY || 'medium';
await mkdir(dir, { recursive: true });
const { page, browser, errors } = await openValley(width, height, quality);
const button = (name) => page.getByRole('button', { name, exact: true });
const samples = {};
const read = () => page.evaluate(() => window.valleyReview.stats());
const snap = (name) => page.screenshot({ path: dir + '/' + name + '.jpg', quality: 92 });

async function view(index, calendar) {
  await page.evaluate(
    ([i, time]) => {
      window.valleyReview.climate(time ?? undefined);
      window.valleyReview.view(i);
    },
    [index, calendar],
  );
  await frames(page, calendar === undefined ? 16 : 128);
}
async function move(key, axis, target, sign = 1) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ([axis, target, sign]) => {
        return (window.valleyReview.stats().visit[axis] - target) * sign >= 0;
      },
      [axis, target, sign],
      { timeout: 18000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}
async function look(dx, dy) {
  const x = Math.round(width / 2),
    y = Math.round(height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
  await frames(page, 16);
}
async function measure(label) {
  await frames(page, 305);
  const {
    fps,
    p95,
    p99,
    calls,
    triangles,
    backend,
    resolution,
    loadMs,
    quality,
    cpuSubmitMs,
    textures,
    geometries,
  } = await read();
  samples[label] = {
    fps,
    p95,
    p99,
    calls,
    triangles,
    backend,
    resolution,
    loadMs,
    quality,
    cpuSubmitMs,
    textures,
    geometries,
  };
}

try {
  await button('Enter valley').click();
  await view(11);
  await snap('larch-before');
  await view(15);
  await snap('observatory-before');
  // The completed fixture takes the same local-save path as a finished campaign.
  const seed = (await read()).farm;
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem('campaign-capture-setup')) return;
    sessionStorage.setItem('campaign-capture-setup', '1');
    const time = 4 * 384 + 40;
    const site = { x: 15.7, z: 23, floor: 2.205, footing: 0.506 };
    localStorage.setItem(
      'forgotten-valley.farm.v1',
      JSON.stringify({
        version: 2,
        ...seed,
        time,
        stock: { ...seed.stock, seeds: 12, grain: 6, flour: 8, timber: 9, stone: 7, wool: 2, cloth: 1 },
        crops: [time - 1, time - 1, time - 1, time - 1, time - 1, time - 1],
        planted: [time - 30, time - 30, time - 30, time - 30, time - 30, time - 30],
        granary: { site, readyAt: null, flour: 9 },
        recoveredStone: true,
        campaign: {
          ...seed.campaign,
          inheritance: true,
          met: true,
          northChart: true,
          caveNote: true,
          solved: true,
          dials: [0, 1, 3],
          farms: [1, 2],
          harvests: [2, 1],
          deliveries: 1,
          sold: 3,
          scopeReadyAt: 3,
          lens: true,
          coins: 19,
          contracts: 1,
        },
      }),
    );
  }, seed);
  await page.reload();
  await button('Enter valley').click();
  await expectFinished();
  if ((await read()).farm.granary?.flour !== 9)
    throw new Error('Review fixture did not restore the granary.');
  await view(11, 4 * 384 + 4);
  await snap('larch-autumn');
  await measure('larch-autumn');
  await button('Explore on foot').click();
  await move('w', 'z', 69.32, -1);
  await look(157, -28);
  await snap('larch-interior');
  await button('Return to strategy').click();
  await view(13, 6 * 384 + 65);
  await snap('high-meadow-winter');
  await measure('high-meadow-winter');
  await view(12, 2 * 384 + 112);
  await snap('market-summer');
  await view(16, 60);
  await snap('stone-bridge');
  await view(14);
  await snap('grotto-entrance');
  await button('Explore on foot').click();
  await move('w', 'z', 99.22, -1);
  await frames(page, 18);
  await snap('grotto-interior');
  await measure('grotto-interior');
  await button('Return to strategy').click();
  await view(15, 135);
  await snap('observatory-evening');
  await view(15, 21);
  await button('Explore on foot').click();
  await move('w', 'z', -149.70, -1);
  await move('d', 'x', 56.18);
  await look(-25, 82);
  await snap('observatory-interior');
  await measure('observatory-interior');
  await button('Return to strategy').click();
  await view(0, 218);
  await snap('valley-night');
  await button('Switch language').click();
  await button('Harta văii').click();
  await snap('map-ro');
  await page.keyboard.press('Escape');
  await button('Jurnalul campaniei').click();
  await snap('campaign-ro');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1024, height: 640 });
  await button('Registrul fermei').click();
  await snap('ledger-ro');
  await writeFile(dir + '/capture.json', JSON.stringify({ samples, errors }, null, 2));
  console.log(dir, samples, errors);
  if (errors.some((error) => error.startsWith('error'))) process.exitCode = 1;
} finally {
  await browser.close();
}

async function expectFinished() {
  await page.waitForFunction(() => window.valleyReview?.stats().farm.campaign.contracts === 1, null, {
    timeout: 12000,
  });
}
