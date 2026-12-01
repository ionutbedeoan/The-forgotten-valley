import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { openValley, frames } from './browser.mjs';
const dir = 'evidence/' + (process.argv[2] || 'current');
const quality = process.argv[3] || 'medium';
const original = process.argv[4] ? JSON.parse(await readFile(process.argv[4], 'utf8')).reports : null;
await mkdir(dir, { recursive: true });
const { page, browser, errors } = await openValley(1366, 768, quality);
try {
  await page.screenshot({ path: dir + '/title.jpg', type: 'jpeg', quality: 92 });
  await page.getByRole('button', { name: 'Enter valley', exact: true }).click();
  await page.screenshot({ path: dir + '/hud.jpg', type: 'jpeg', quality: 91 });
  await page.keyboard.press('h');
  const reports = [];
  for (const [i, name] of ['overview', 'river', 'forest', 'farm', 'mountain', 'golden'].entries()) {
    if (i === 5) {
      await page.keyboard.press('h');
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      await page.getByRole('button', { name: 'Golden hour', exact: true }).click();
      await page.getByRole('button', { name: 'Close dialog' }).click();
      await page.keyboard.press('h');
    }
    await page.evaluate((i) => window.valleyReview.view(i), i);
    if (original) await page.evaluate((p) => window.valleyReview.pose(p), { lift: 0, ...original[i].camera });
    await frames(page, 20);
    await page.screenshot({ path: dir + '/' + name + '.jpg', type: 'jpeg', quality: 92 });
    reports.push(await page.evaluate(() => window.valleyReview.stats()));
  }
  await writeFile(dir + '/capture.json', JSON.stringify({ reports, errors }, null, 2));
  console.log(
    dir,
    reports.map((r) => [r.camera.id, Math.round(r.fps), r.calls, r.triangles]),
    errors.slice(0, 4),
  );
  if (errors.some((e) => /error|invalid/i.test(e))) process.exitCode = 1;
} finally {
  await browser.close();
}
