import { test, expect, type Page } from '@playwright/test';
import { valleyBounds } from '../src/world/valley-layout';

async function open(page: Page) {
  await page.goto('/?review=1');
  await page.waitForFunction(() => window.valleyReview?.stats().loaded);
  await expect(page.getByRole('button', { name: 'Enter valley', exact: true })).toBeEnabled();
}
const world = (page: Page) => page.evaluate(() => window.valleyReview!.stats());
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('playthrough from title to meadow, river and pause', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await open(page);
  await button(page, 'Field guide').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Enter valley').click();
  const origin = (await world(page)).camera;
  await page.keyboard.down('w');
  await expect.poll(async () => (await world(page)).camera.z).toBeLessThan(origin.z - 0.7);
  await page.keyboard.up('w');
  await page.mouse.move(600, 380);
  await page.mouse.wheel(0, -360);
  await expect.poll(async () => (await world(page)).camera.radius).toBeLessThan(origin.radius - 2);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(655, 410, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await expect.poll(async () => (await world(page)).camera.yaw).toBeLessThan(origin.yaw - 0.09);
  await page.mouse.move(600, 300);
  await page.mouse.down();
  await page.mouse.move(430, 265, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.press('r');
  await expect.poll(async () => Math.abs((await world(page)).camera.z - origin.z)).toBeLessThan(0.15);
  await button(page, 'Next viewpoint').click();
  await button(page, 'Inspect Millrace Falls').click();
  await expect(page.getByRole('heading', { name: 'Millrace Falls' })).toBeVisible();
  await button(page, 'Close field note').click();
  await button(page, 'Hide interface').click();
  await expect(button(page, 'Settings')).toBeHidden();
  await page.keyboard.press('h');
  await button(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Valley paused' })).toBeVisible();
  await button(page, 'Resume').click();
  await button(page, 'Settings').click();
  await button(page, 'Medium').click();
  await button(page, 'Early morning').click();
  await button(page, 'River ambience').click();
  await expect(button(page, 'River ambience')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Close dialog').click();
  await expect.poll(async () => (await world(page)).light).toBe('morning');
  await button(page, 'Pause').click();
  await button(page, 'Return to title').click();
  await expect(button(page, 'Enter valley')).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => window.valleyReview?.stats().loaded);
  expect((await world(page)).quality).toBe('medium');
  expect((await world(page)).light).toBe('morning');
  expect(errors).toEqual([]);
});

test('repeat route, limits, resize, graphics resources and restored context', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await button(page, 'Enter valley').click();
  await page.mouse.move(600, 350);
  await page.mouse.down();
  await page.mouse.move(-2200, -2200, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () =>
      Math.max(Math.abs((await world(page)).camera.x), Math.abs((await world(page)).camera.z)),
    )
    .toBeGreaterThan(74.8);
  const cam = (await world(page)).camera;
  expect(cam.x).toBeGreaterThanOrEqual(valleyBounds.west);
  expect(cam.x).toBeLessThanOrEqual(valleyBounds.east);
  expect(cam.z).toBeGreaterThanOrEqual(valleyBounds.north);
  expect(cam.z).toBeLessThanOrEqual(valleyBounds.south);
  await page.keyboard.press('r');
  await button(page, 'Settings').click();
  for (const q of ['Ultra', 'Low', 'Medium', 'Ultra', 'Low']) {
    await button(page, q).click();
    await expect.poll(async () => (await world(page)).quality).toBe(q.toLowerCase());
  }
  await button(page, 'Golden hour').click();
  await button(page, 'Close dialog').click();
  await button(page, 'Previous viewpoint').click();
  const switched = (await world(page)).frames;
  await expect.poll(async () => (await world(page)).frames).toBeGreaterThan(switched + 8);
  const before = await world(page);
  for (const [width, height] of [
    [1920, 1080],
    [2560, 1440],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await world(page)).resolution[0]).toBe(Math.floor(width * 0.82));
  }
  await page.evaluate(() => {
    const gl = document.querySelector('canvas')!.getContext('webgl2')!;
    const ext = gl.getExtension('WEBGL_lose_context')!;
    ext.loseContext();
    setTimeout(() => ext.restoreContext(), 900);
  });
  await expect(page.getByRole('status')).toContainText('Graphics paused');
  await expect(page.getByRole('status')).toBeHidden();
  await expect.poll(async () => (await world(page)).frames).toBeGreaterThan(before.frames + 6);
  expect((await world(page)).geometries).toBeLessThanOrEqual(before.geometries + 4);
  await button(page, 'Field guide').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

test('missing terrain image gives feedback and retains controls', async ({ page }) => {
  await page.route('**/assets/land/sward-color.webp', (r) => r.abort());
  await open(page);
  await expect(page.getByRole('status')).toContainText('could not be loaded');
  await button(page, 'Dismiss warning').click();
  await button(page, 'Enter valley').click();
  await expect(button(page, 'Next viewpoint')).toBeVisible();
});

test('unsupported small screen gives desktop guidance', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByText('Open the valley on a desktop or laptop', { exact: false })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.setViewportSize({ width: 1366, height: 768 });
  await button(page, 'Enter valley').click();
  await button(page, 'Settings').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(button(page, 'Enter valley')).toBeEnabled();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('frozen view renders the same pixels after a return trip', async ({ page }) => {
  await open(page);
  await button(page, 'Enter valley').click();
  await page.keyboard.press('h');
  const settle = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          let remaining = 12;
          function tick() {
            if (--remaining <= 0) resolve();
            else requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        }),
    );
  await page.evaluate(() => window.valleyReview!.view(1));
  await settle();
  const patch = { x: 390, y: 200, width: 330, height: 240 };
  const a = await page.screenshot({ clip: patch });
  await page.evaluate(() => window.valleyReview!.view(4));
  await settle();
  const b = await page.screenshot({ clip: patch });
  expect(a.equals(b)).toBe(false);
  await page.evaluate(() => window.valleyReview!.view(1));
  await settle();
  const c = await page.screenshot({ clip: patch });
  expect(a.equals(c)).toBe(true);
});
