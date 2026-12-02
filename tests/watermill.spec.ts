import { expect, test, type Page } from '@playwright/test';
import { millArrivalZ, millSite } from '../src/world/mill-site';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const stats = (page: Page) => page.evaluate(() => window.valleyReview!.stats());

test('crosses the mill bridge, enters the room, collides with machinery and walks back to strategy', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await page.keyboard.press('m');
  await button(page, 'The watermill').focus();
  await page.keyboard.press('Enter');
  const before = (await stats(page)).camera;
  expect(before.id).toBe('mill');
  await page.evaluate(() => window.valleyReview!.freeze(undefined));
  const angle = (await stats(page)).wheelAngle;
  await expect.poll(async () => (await stats(page)).wheelAngle).not.toBe(angle);
  await button(page, 'Inspect The watermill').click();
  await button(page, 'Walk to the watermill').click();
  await expect(page.getByText('Approaching the bridge…')).toBeVisible();
  await expect(button(page, 'Leave watermill')).toBeVisible();
  expect((await stats(page)).visit.z).toBeCloseTo(millArrivalZ);
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.valleyReview!.stats().visit.x > 0.8);
  await page.waitForTimeout(240);
  await page.keyboard.up('d');
  expect((await stats(page)).visit.x).toBeLessThan(millSite.bridgeHalfWidth - 0.35);
  await page.keyboard.down('a');
  await page.waitForFunction(() => window.valleyReview!.stats().visit.x < 0.03);
  await page.keyboard.up('a');
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.valleyReview!.stats().visit.z < 0.55);
  await page.keyboard.up('w');
  expect((await stats(page)).visit.eye[0]).toBeLessThan(-18.3);
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.valleyReview!.stats().visit.x > 0.76);
  await page.waitForTimeout(260);
  await page.keyboard.up('d');
  expect((await stats(page)).visit.x).toBeLessThan(1);
  await page.keyboard.down('a');
  await page.waitForFunction(() => window.valleyReview!.stats().visit.x < 0.03);
  await page.keyboard.up('a');
  await page.keyboard.down('s');
  await page.waitForFunction(() => window.valleyReview!.stats().visit.mode === 'leaving');
  await page.keyboard.up('s');
  await expect(button(page, 'Valley map')).toBeVisible();
  expect((await stats(page)).camera).toEqual(before);
  expect(errors).toEqual([]);
});

test('reduced-motion mill entry and exit preserve the strategy view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await button(page, 'Valley map').click();
  await button(page, 'The watermill').click();
  const before = (await stats(page)).camera;
  expect(before.id).toBe('mill');
  await button(page, 'Inspect The watermill').click();
  await button(page, 'Walk to the watermill').click();
  expect((await stats(page)).visit.mode).toBe('inside');
  expect((await stats(page)).visit.z).toBeCloseTo(millArrivalZ);
  expect((await stats(page)).wheelAngle).toBe(0);
  await button(page, 'Leave watermill').click();
  expect((await stats(page)).visit.mode).toBe('strategy');
  expect((await stats(page)).camera).toEqual(before);
});
