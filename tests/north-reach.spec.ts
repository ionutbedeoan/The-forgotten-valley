import { expect, test, type Page } from '@playwright/test';
import { valleyBounds } from '../src/world/valley-layout';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const camera = (page: Page) => page.evaluate(() => window.valleyReview!.stats().camera);

test('map destinations lead to the northern trail and back to the farmhouse', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await button(page, 'Valley map').click();
  const map = page.getByRole('dialog', { name: 'Valley map' });
  await expect(map).toBeVisible();
  await expect(map.getByRole('img', { name: 'Current camera position' })).toBeVisible();
  await map.getByRole('button', { name: 'Glasswater Tarn', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(map).toBeHidden();
  expect((await camera(page)).z).toBeLessThan(-110);
  await button(page, 'Inspect Glasswater Tarn').click();
  await expect(page.getByRole('heading', { name: 'Glasswater Tarn' })).toBeVisible();
  await button(page, 'Close field note').click();
  await button(page, 'Next viewpoint').click();
  await button(page, 'Inspect The surveyor’s rest').click();
  await expect(page.getByRole('heading', { name: 'The surveyor’s rest' })).toBeVisible();
  await button(page, 'Close field note').click();
  await button(page, 'Valley map').click();
  await button(page, 'The farmhouse').click();
  expect((await camera(page)).id).toBe('farm');
  await button(page, 'Inspect The forgotten farmhouse').click();
  await button(page, 'Enter farmhouse').click();
  await expect(button(page, 'Leave farmhouse')).toBeVisible();
  await button(page, 'Leave farmhouse').click();
  await expect(button(page, 'Valley map')).toBeVisible();
  expect((await camera(page)).id).toBe('farm');
  expect(errors).toEqual([]);
});

test('normal camera movement reaches beyond the old edge and clamps at the new north boundary', async ({
  page,
}) => {
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await page.evaluate(() =>
    window.valleyReview!.pose({
      id: 'north-route',
      name: 'North trail',
      x: 24,
      z: -71,
      yaw: 0,
      radius: 36,
      pitch: 0.42,
      lift: 0.025,
    }),
  );
  await page.keyboard.down('w');
  await expect.poll(async () => (await camera(page)).z).toBeLessThan(-87);
  await page.keyboard.up('w');
  await page.mouse.move(594, 365);
  await page.mouse.down();
  await page.mouse.move(594, -2300, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => (await camera(page)).z).toBeLessThan(valleyBounds.north + 0.25);
  expect((await camera(page)).z).toBeGreaterThanOrEqual(valleyBounds.north);
  await page.keyboard.press('r');
  await expect.poll(async () => (await camera(page)).z).toBeGreaterThan(-24);
});
