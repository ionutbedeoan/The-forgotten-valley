import { expect, test, type Page } from '@playwright/test';
import { interiorArrivalZ } from '../src/world/farm-site';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const stats = (page: Page) => page.evaluate(() => window.valleyReview!.stats());
async function openFarmView(page: Page) {
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await page.evaluate(() => window.valleyReview!.view(3));
}

test('enters through the doorway and returns to the saved strategy camera', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await openFarmView(page);
  const saved = (await stats(page)).camera;
  await page.mouse.click(893, 361);
  await expect(page.getByRole('heading', { name: 'The forgotten farmhouse' })).toBeVisible();
  await button(page, 'Enter farmhouse').click();
  await expect(page.getByText('Approaching the farmhouse…')).toBeVisible();
  await expect(button(page, 'Enter farmhouse')).toBeHidden();
  await expect.poll(async () => (await stats(page)).farmhouse.eye[0]).toBeGreaterThan(30.65);
  await expect(button(page, 'Leave farmhouse')).toBeVisible();
  const arrival = (await stats(page)).farmhouse;
  expect(arrival.mode).toBe('inside');
  expect(arrival.z).toBeCloseTo(interiorArrivalZ, 3);
  await page.keyboard.down('w');
  await expect.poll(async () => (await stats(page)).farmhouse.z).toBeLessThan(1.25);
  await page.keyboard.up('w');
  await page.mouse.move(655, 366);
  await page.mouse.down();
  await page.mouse.move(756, 385, { steps: 5 });
  await page.mouse.up();
  expect((await stats(page)).farmhouse.yaw).toBeLessThan(arrival.yaw - 0.22);
  await button(page, 'Settings').click();
  const before = (await stats(page)).farmhouse;
  await button(page, 'Medium').click();
  await button(page, 'Golden hour').click();
  await page.keyboard.press('w');
  expect((await stats(page)).farmhouse.z).toBeCloseTo(before.z, 3);
  await button(page, 'Close dialog').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(async () => (await stats(page)).resolution[0]).toBe(1920);
  expect((await stats(page)).farmhouse.mode).toBe('inside');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Valley paused' })).toBeVisible();
  await button(page, 'Resume').click();
  await button(page, 'Leave farmhouse').click();
  await expect(page.getByText('Returning to the valley…')).toBeVisible();
  await expect.poll(async () => (await stats(page)).farmhouse.mode).toBe('strategy');
  expect((await stats(page)).camera).toEqual(saved);
  expect(errors).toEqual([]);
});

test('keyboard entry, walls, furniture and the physical exit work with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFarmView(page);
  await button(page, 'Inspect The forgotten farmhouse').focus();
  await page.keyboard.press('Enter');
  await button(page, 'Enter farmhouse').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Leave farmhouse')).toBeVisible();
  expect((await stats(page)).farmhouse.mode).toBe('inside');
  await page.keyboard.down('d');
  await expect.poll(async () => (await stats(page)).farmhouse.x).toBeGreaterThan(3.75);
  await page.keyboard.up('d');
  const side = (await stats(page)).farmhouse.x;
  expect(side).toBeLessThanOrEqual(3.91);
  await page.keyboard.down('s');
  await expect.poll(async () => (await stats(page)).farmhouse.z).toBeGreaterThan(2.95);
  await page.waitForTimeout(420);
  await page.keyboard.up('s');
  expect((await stats(page)).farmhouse.z).toBeLessThanOrEqual(3.01);
  expect((await stats(page)).farmhouse.mode).toBe('inside');
  await button(page, 'Leave farmhouse').click();
  await expect.poll(async () => (await stats(page)).farmhouse.mode).toBe('strategy');
  await button(page, 'Inspect The forgotten farmhouse').click();
  await button(page, 'Enter farmhouse').click();
  await expect(button(page, 'Leave farmhouse')).toBeVisible();
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.valleyReview!.stats().farmhouse.z < -0.48);
  await page.keyboard.up('w');
  expect((await stats(page)).farmhouse.z).toBeGreaterThan(-1.28);
  await page.keyboard.down('d');
  await expect.poll(async () => (await stats(page)).farmhouse.x).toBeGreaterThan(0.85);
  await page.waitForTimeout(360);
  await page.keyboard.up('d');
  expect((await stats(page)).farmhouse.x).toBeLessThan(1.05);
  await button(page, 'Leave farmhouse').click();
  await button(page, 'Inspect The forgotten farmhouse').click();
  await button(page, 'Enter farmhouse').click();
  await expect(button(page, 'Leave farmhouse')).toBeVisible();
  // Walk backwards through the real door. Only the aligned passage can trigger exit.
  await page.keyboard.down('s');
  await expect.poll(async () => (await stats(page)).farmhouse.mode).toBe('strategy');
  await page.keyboard.up('s');
  await expect(button(page, 'Next viewpoint')).toBeVisible();
});

test('unavailable farmhouse scan uses a fallback while keeping the route playable', async ({ page }) => {
  await page.route('**/assets/farm/lime-diff.webp', (r) => r.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFarmView(page);
  await expect(page.getByText(/asset could not be loaded.*lime-diff/i)).toBeVisible();
  await button(page, 'Dismiss warning').click();
  await button(page, 'Inspect The forgotten farmhouse').click();
  await button(page, 'Enter farmhouse').click();
  await expect(button(page, 'Leave farmhouse')).toBeVisible();
});
