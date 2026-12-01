import { openValley, frames } from './browser.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = 'evidence/north-reach/' + (process.argv[2] || 'release');
await mkdir(dir, { recursive: true });
const { page, browser, errors } = await openValley(1366, 768, 'medium');
const b = (name) => page.getByRole('button', { name, exact: true });
try {
  await b('Enter valley').click();
  await b('Valley map').click();
  await frames(page, 4);
  await page.screenshot({ path: dir + '/map.jpg', quality: 92 });
  await b('Glasswater Tarn').click();
  await frames(page, 16);
  await page.screenshot({ path: dir + '/tarn.jpg', quality: 92 });
  await b('Inspect Glasswater Tarn').click();
  await page.screenshot({ path: dir + '/landing-note.jpg', quality: 90 });
  await b('Close field note').click();
  await b('Next viewpoint').click();
  await frames(page, 16);
  await page.screenshot({ path: dir + '/lookout.jpg', quality: 92 });
  const stats = await page.evaluate(() => window.valleyReview.stats());
  await page.evaluate(() =>
    window.valleyReview.pose({
      id: 'north-route',
      name: 'North trail',
      x: 24,
      z: -101,
      yaw: 1.55,
      radius: 40,
      pitch: 0.88,
      lift: 0.03,
    }),
  );
  await frames(page, 10);
  await page.screenshot({ path: dir + '/trail.jpg', quality: 92 });
  await b('Valley map').click();
  await b('The farmhouse').click();
  await frames(page, 12);
  await page.screenshot({ path: dir + '/farmhouse.jpg', quality: 90 });
  await writeFile(dir + '/capture.json', JSON.stringify({ stats, errors }, null, 2));
  console.log(dir, errors);
  if (errors.some((error) => error.startsWith('error'))) process.exitCode = 1;
} finally {
  await browser.close();
}
