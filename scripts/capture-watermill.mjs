import { mkdir, writeFile } from 'node:fs/promises';
import { frames, openValley } from './browser.mjs';

const dir = 'evidence/watermill/' + (process.argv[2] || 'final');
await mkdir(dir, { recursive: true });
const { page, browser, errors } = await openValley(1366, 768, 'medium');
const button = (name) => page.getByRole('button', { name, exact: true });
const capture = async (name) => page.screenshot({ path: `${dir}/${name}.jpg`, quality: 92 });
try {
  await button('Enter valley').click();
  await button('Valley map').click();
  await capture('map');
  await button('The watermill').click();
  await frames(page, 26);
  await capture('millrace');
  await button('Inspect The watermill').click();
  await button('Walk to the watermill').click();
  await button('Leave watermill').waitFor();
  await frames(page, 12);
  await capture('bridge');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.valleyReview.stats().visit.z < 2.45);
  await page.keyboard.up('w');
  await page.keyboard.press('h');
  await capture('room');
  await page.mouse.move(640, 429);
  await page.mouse.down();
  await page.mouse.move(802, 385, { steps: 8 });
  await page.mouse.up();
  await capture('millstone');
  const stats = await page.evaluate(() => window.valleyReview.stats());
  await page.keyboard.press('h');
  await button('Leave watermill').click();
  await button('Valley map').waitFor();
  await frames(page, 16);
  await page.evaluate(() =>
    window.valleyReview.pose({
      id: 'flume',
      name: 'Millrace',
      x: -12.8,
      z: -24.8,
      radius: 10.7,
      pitch: 0.42,
      yaw: 1.82,
      lift: 0.07,
    }),
  );
  await frames(page, 20);
  await capture('wheel');
  await writeFile(dir + '/capture.json', JSON.stringify({ stats, errors }, null, 2));
  console.log(dir, errors);
  if (errors.some((error) => error.startsWith('error'))) process.exitCode = 1;
} finally {
  await browser.close();
}
