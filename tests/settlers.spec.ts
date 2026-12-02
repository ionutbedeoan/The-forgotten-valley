import { expect, test, type Page } from '@playwright/test';
import { barn, barnDoor, farmyardStart, pen } from '../src/world/barn-site';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const stats = (page: Page) => page.evaluate(() => window.valleyReview!.stats());

async function walk(page: Page, key: string, axis: 'x' | 'z', target: number, before = false) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ([axis, target, before]) => {
        const position = window.valleyReview!.stats().visit[axis];
        return before ? position <= target : position >= target;
      },
      [axis, target, before] as const,
    );
  } finally {
    await page.keyboard.up(key);
  }
}

test('walks out of the farmhouse, through both barn doors and into the paddock', async ({ page }) => {
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await button(page, 'Valley map').click();
  await button(page, 'The meadow barn').click();
  const saved = (await stats(page)).camera;
  expect(saved.id).toBe('barn');
  await button(page, 'Inspect The meadow barn').click();
  await button(page, 'Walk the farmyard').click();
  expect((await stats(page)).visit.x).toBeCloseTo(farmyardStart.x, 1);
  await walk(page, 'a', 'x', 31.6);
  expect((await stats(page)).visit.eye[1]).toBeCloseTo(4.1, 1);
  await walk(page, 'd', 'x', farmyardStart.x, true);
  await walk(page, 'w', 'z', 16.95);
  await walk(page, 'a', 'x', barn.x - 0.04);
  await walk(page, 'w', 'z', 20.85);
  await walk(page, 'd', 'x', 31.8, true);
  expect((await stats(page)).visit.eye[1]).toBeCloseTo(barn.floor + 1.59, 2);
  await walk(page, 'a', 'x', barn.x - 0.05);
  await walk(page, 'w', 'z', pen.north + 1.4);
  expect((await stats(page)).visit.z).toBeGreaterThan(barnDoor.south);
  await expect(page.getByRole('button', { name: /Observe (Clover|Bracken)/ })).toBeVisible();
  await page.keyboard.press('i');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Sheep', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await walk(page, 'd', 'x', 33.77, true);
  await walk(page, 'w', 'z', 30.62);
  await page.keyboard.down('w');
  await page.waitForTimeout(540);
  await page.keyboard.up('w');
  expect((await stats(page)).visit.z).toBeLessThan(30.92);
  await page.keyboard.press('f');
  await expect(button(page, 'Explore on foot')).toBeVisible();
  expect((await stats(page)).camera).toEqual(saved);
});

test('loads and animates the settlement and observes the timed routes from work to rest', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  const settlement = async () => (await stats(page)).settlement;
  expect((await settlement()).errors).toEqual([]);
  await expect.poll(async () => (await settlement()).people.filter((a) => a.loaded).length).toBe(6);
  await page.keyboard.press('j');
  const journal = page.getByRole('dialog', { name: 'The first settlers' });
  await expect(journal).toBeVisible();
  await expect(journal.getByText('Carpenter', { exact: true })).toBeVisible();
  await expect(journal.getByText('Miller', { exact: true })).toBeVisible();
  const person = async (id: string) => (await settlement()).people.find((a) => a.id === id)!;
  const hour = (value: number) => page.evaluate((value) => window.valleyReview!.settlementHour(value), value);
  await hour(7.31);
  await expect.poll(async () => (await person('ansel')).activity).toBe('walk');
  const pathPosition = await person('ansel');
  await hour(7.6);
  await expect
    .poll(async () =>
      Math.hypot((await person('ansel')).x - pathPosition.x, (await person('ansel')).z - pathPosition.z),
    )
    .toBeGreaterThan(2);
  await hour(9.66);
  await expect(journal.getByText('Grinding grain', { exact: true })).toBeVisible();
  await expect.poll(async () => (await person('clover')).activity).toBe('graze');
  expect((await person('clover')).z).toBeGreaterThan(pen.north);
  await hour(23.6);
  await expect.poll(async () => (await person('clover')).activity).toBe('rest');
  expect((await person('clover')).z).toBeLessThan(barnDoor.south);
  await expect.poll(async () => (await person('ansel')).activity).toBe('rest');
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    window.valleyReview!.view(9);
    window.valleyReview!.settlementHour(9.66);
    window.valleyReview!.freeze(undefined);
  });
  await expect.poll(async () => (await person('clover')).activity).toBe('graze');
  const bone = (await person('clover')).joint;
  await expect.poll(async () => (await person('clover')).joint).not.toBe(bone);
  expect(errors).toEqual([]);
});

test('explores the north shore on foot and stops at the water', async ({ page }) => {
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await button(page, 'Valley map').click();
  await button(page, 'Glasswater Tarn').click();
  const saved = (await stats(page)).camera;
  await page.keyboard.press('f');
  await expect(button(page, 'Return to strategy')).toBeVisible();
  const start = (await stats(page)).visit;
  expect(start.z).toBeLessThan(-120);
  await page.keyboard.down('w');
  await expect.poll(async () => (await stats(page)).visit.x).toBeLessThan(start.x - 0.6);
  await page.waitForTimeout(1400);
  const bank = (await stats(page)).visit;
  await page.waitForTimeout(580);
  await page.keyboard.up('w');
  expect((await stats(page)).visit.x).toBeCloseTo(bank.x, 1);
  expect(bank.x).toBeGreaterThan(16);
  await button(page, 'Return to strategy').click();
  expect((await stats(page)).camera).toEqual(saved);
});
