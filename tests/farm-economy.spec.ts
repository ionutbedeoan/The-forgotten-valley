import { expect, test, type Page } from '@playwright/test';
import { farmKey } from '../src/world/farm-economy';
import { surveyedSites } from '../src/world/field-sites';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const advance = (page: Page, seconds: number) =>
  page.evaluate((s) => window.valleyReview!.advanceFarm(s), seconds);
const world = (page: Page) => page.evaluate(() => window.valleyReview!.stats());
const ledger = (page: Page) => page.getByRole('dialog', { name: 'Farm ledger' });
const survey = (page: Page) => page.getByRole('region', { name: 'Granary survey' });

test('cultivates both beds, surveys a footprint, resumes a build and fills the granary', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await page.keyboard.press('b');
  await expect(ledger(page)).toBeVisible();
  await button(page, 'Sow Brook bed').click();
  await button(page, 'Sow Meadow bed').click();
  await expect(button(page, 'Harvest Brook bed')).toBeDisabled();
  await button(page, 'Survey a site').click();
  await expect(survey(page)).toBeVisible();
  await expect(button(page, 'Build granary')).toBeDisabled();
  await expect(survey(page).getByRole('status')).toContainText('dry, level site');
  await page.mouse.click(664, 332);
  await expect(survey(page).getByRole('status')).toContainText('wheat beds');
  await button(page, 'Upper meadow').click();
  await expect(survey(page).getByRole('status')).toContainText('dry, level site');
  await page.keyboard.press('Escape');
  await expect(survey(page)).toHaveCount(0);
  await page.keyboard.press('b');
  await button(page, 'Split a log').click();
  await button(page, 'Recover stone').click();
  await expect(button(page, 'Recover stone')).toBeDisabled();
  await advance(page, 24);
  await button(page, 'Harvest Brook bed').click();
  await button(page, 'Harvest Meadow bed').click();
  await button(page, 'Mill grain').click();
  await expect(button(page, 'Mill grain')).toBeDisabled();
  await button(page, 'Survey a site').click();
  await expect(button(page, 'Build granary')).toBeEnabled();
  await button(page, 'Build granary').click();
  await expect(survey(page)).toHaveCount(0);
  expect((await world(page)).farm.stock).toMatchObject({ grain: 8, logs: 2, timber: 1, stone: 1 });

  await advance(page, 5);
  await page.reload();
  await button(page, 'Enter valley').click();
  await button(page, 'Farm ledger').click();
  await expect(ledger(page).getByText('Building · 9 s')).toBeVisible();
  await expect(button(page, 'Store flour')).toBeDisabled();
  await advance(page, 4);
  expect((await world(page)).farm.stock.flour).toBe(3);
  await button(page, 'Mill grain').click();
  await advance(page, 9);
  await button(page, 'Store flour').click();
  await expect(ledger(page).getByText('Winter reserve stocked')).toBeVisible();
  await expect(ledger(page).getByLabel('Winter reserve', { exact: true })).toHaveText('6 / 6');
  await expect(button(page, 'Store flour')).toBeDisabled();
  expect((await world(page)).farm.stock).toMatchObject({ grain: 4, flour: 0, timber: 1, stone: 1 });

  await page.reload();
  await button(page, 'Enter valley').click();
  await button(page, 'Farm ledger').click();
  await expect(ledger(page).getByText('Winter reserve stocked')).toBeVisible();
  await button(page, 'Go to the wheat fields').click();
  await expect.poll(async () => (await world(page)).camera.id).toBe('fields');
  expect((await world(page)).settlement.errors).toEqual([]);
  expect(errors).toEqual([]);
});

test('walks from the meadow trail into a completed granary and stops at its wall', async ({ page }) => {
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await button(page, 'Farm ledger').click();
  await button(page, 'Split a log').click();
  await button(page, 'Recover stone').click();
  await advance(page, 8);
  await button(page, 'Survey a site').click();
  await button(page, 'Build granary').click();
  await advance(page, 14);
  await button(page, 'Farm ledger').click();
  await button(page, 'Go to the wheat fields').click();
  await page.keyboard.press('f');
  await expect(button(page, 'Return to strategy')).toBeVisible();
  const { x, z } = surveyedSites[0];
  const walk = async (key: string, axis: 'x' | 'z', target: number, sign: number) => {
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(
        ([axis, target, sign]) => {
          return (window.valleyReview!.stats().visit[axis] - target) * sign >= 0;
        },
        [axis, target, sign] as const,
        { timeout: 8000 },
      );
    } finally {
      await page.keyboard.up(key);
    }
  };
  await walk('a', 'z', z + 2.56, 1);
  await walk('w', 'x', x + 0.12, -1);
  await walk('d', 'z', z + 0.8, -1);
  const inside = await world(page);
  expect(inside.visit.eye[1]).toBeCloseTo(inside.farm.granary!.site.floor + 1.59, 2);
  await page.keyboard.down('d');
  await expect.poll(async () => (await world(page)).visit.z).toBeLessThan(z - 1.6);
  await page.waitForTimeout(300);
  await page.keyboard.up('d');
  expect((await world(page)).visit.z).toBeGreaterThan(z - 1.76);
  await walk('a', 'z', z + 2.6, 1);
  await page.keyboard.press('f');
  await expect(button(page, 'Explore on foot')).toBeVisible();
});

test('advances farm jobs on the production clock at a shorter viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto('/');
  await button(page, 'Enter valley').click();
  await button(page, 'Farm ledger').click();
  await expect(button(page, 'Survey a site')).toBeInViewport();
  await button(page, 'Split a log').click();
  await expect(ledger(page).getByText(/Splitting/)).toBeVisible();
  await expect(ledger(page).getByText('1 log → 4 timber')).toBeVisible({ timeout: 22000 });
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).stock.timber, farmKey)).toBe(9);
});
