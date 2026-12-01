import { mkdir, writeFile } from 'node:fs/promises';
import { frames, openValley } from './browser.mjs';

const destination = 'evidence/farmhouse/' + (process.argv[2] || 'release');
await mkdir(destination, { recursive: true });
const { page, browser, errors } = await openValley(1366, 768, process.argv[3] || 'medium');
const button = (name) => page.getByRole('button', { name, exact: true });
const snap = async (name) => page.screenshot({ path: destination + '/' + name + '.jpg', quality: 92 });
const stats = () => page.evaluate(() => window.valleyReview.stats());
try {
  await button('Enter valley').click();
  await page.evaluate(() => window.valleyReview.view(3));
  await frames(page, 12);
  await snap('exterior');
  await button('Inspect The forgotten farmhouse').click();
  await snap('field-note');
  const strategy = await stats();
  await button('Enter farmhouse').click();
  await page.waitForFunction(
    () =>
      window.valleyReview.stats().farmhouse.mode === 'entering' &&
      window.valleyReview.stats().farmhouse.eye[0] > 28.1,
  );
  await snap('threshold');
  await page.waitForFunction(() => window.valleyReview.stats().farmhouse.mode === 'inside');
  await frames(page, 8);
  await snap('interior');
  const interior = await stats();
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.valleyReview.stats().farmhouse.z < 0.4);
  await page.keyboard.up('w');
  await page.mouse.move(594, 386);
  await page.mouse.down();
  await page.mouse.move(828, 410, { steps: 10 });
  await page.mouse.up();
  await frames(page, 8);
  await snap('furnishings');
  await button('Leave farmhouse').click();
  await page.waitForFunction(() => window.valleyReview.stats().farmhouse.mode === 'strategy');
  await frames(page, 8);
  await snap('return');
  const returned = await stats();
  if (JSON.stringify(returned.camera) !== JSON.stringify(strategy.camera))
    throw Error('Strategy camera was not restored');
  await writeFile(
    destination + '/capture.json',
    JSON.stringify({ strategy, interior, returned, errors }, null, 2),
  );
  console.log(destination, errors);
  if (errors.some((error) => error.startsWith('error'))) process.exitCode = 1;
} finally {
  await browser.close();
}
