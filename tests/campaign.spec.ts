import { expect, test, type Page } from '@playwright/test';
import {
  cave,
  larchFarm,
  market,
  observatory,
  overlook,
  ridgeFarm,
  stonebridge,
} from '../src/world/valley-layout';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const stats = (page: Page) => page.evaluate(() => window.valleyReview!.stats());
const realClock = process.env.VALLEY_REAL_CLOCK === '1';
async function time(page: Page, seconds: number) {
  if (!realClock) return page.evaluate((s) => window.valleyReview!.advanceFarm(s), seconds);
  const target = (await stats(page)).farm.time + seconds;
  await page.waitForFunction((end) => window.valleyReview!.stats().farm.time >= end, target, {
    timeout: seconds * 2500 + 12000,
  });
}
const dialog = (page: Page) => page.getByRole('dialog');
const close = (page: Page) => page.keyboard.press('Escape');

async function travel(page: Page, name: string) {
  await button(page, 'Valley map').click();
  await button(page, name).click();
  await button(page, 'Explore on foot').click();
}

async function walk(
  page: Page,
  key: string,
  axis: 'x' | 'z',
  target: number,
  sign: number,
  worldSpace = false,
) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ([axis, target, sign, worldSpace]) => {
        const position = window.valleyReview!.stats().visit;
        const coordinate = worldSpace ? position.eye[axis === 'x' ? 0 : 2] : position[axis];
        return (coordinate - target) * sign >= 0;
      },
      [axis, target, sign, worldSpace] as const,
      { timeout: 16000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}

async function interact(page: Page, name: string) {
  await button(page, name + ' I').click();
  await expect(dialog(page)).toBeVisible();
}

async function stopWalk(page: Page) {
  await button(page, 'Return to strategy').click();
}

async function ledger(page: Page) {
  await button(page, 'Farm ledger').click();
}
async function mill(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await button(page, 'Mill grain').click();
    await time(page, 9.1);
  }
}
async function split(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await button(page, 'Split a log').click();
    await time(page, 8.1);
  }
}
async function grow(page: Page, names: string[]) {
  for (const name of names) await button(page, 'Sow ' + name).click();
  await time(page, 42.1);
}
async function marketDoor(page: Page) {
  await travel(page, market.name);
  await walk(page, 'w', 'z', market.z + 3.85, -1);
  await interact(page, 'Trade with the merchant');
}
async function restoreFarm(page: Page, site: typeof larchFarm | typeof ridgeFarm) {
  await travel(page, site.name);
  await walk(page, 'w', 'z', site.z + 4.9, -1);
  await interact(page, site === larchFarm ? 'Inspect Larchfold Farm' : 'Inspect High Meadow Farm');
  await button(page, 'Restore the farm').click();
  await time(page, 16.1);
  await expect(dialog(page).getByText(/farmhouse is ready/)).toBeVisible();
  await close(page);
  // The door is reachable from the place where the order was issued.
  await walk(page, 'w', 'z', site.z + 1.91, -1);
  expect((await stats(page)).visit.eye[1]).toBeCloseTo(site.floor + 1.59, 2);
  await stopWalk(page);
}

test('completes the eight objectives through the connected world and resumes the final save', async ({
  page,
}) => {
  test.setTimeout(realClock ? 900_000 : 300_000);
  page.setDefaultTimeout(18000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  if (realClock) await page.evaluate(() => window.valleyReview!.freeze(undefined));
  await button(page, 'Campaign journal').click();
  await expect(dialog(page).getByLabel('Completed objectives')).toHaveText('0 / 8');
  await button(page, 'Find Read the inheritance letter').click();
  await button(page, 'Enter farmhouse').click();
  await expect(button(page, 'Leave farmhouse')).toBeVisible();
  await walk(page, 'w', 'x', 33.15, 1, true);
  await interact(page, 'Read the inheritance letter');
  await expect(dialog(page).getByText(/house is yours now/)).toBeVisible();
  await close(page);
  await button(page, 'Leave farmhouse').click();
  await expect(button(page, 'Explore on foot')).toBeVisible();

  await page.evaluate(() => window.valleyReview!.settlementHour(9.66));
  await travel(page, 'The watermill');
  await walk(page, 'w', 'x', -17.02, -1);
  await expect(page.getByRole('button', { name: /Speak to Ansel/ })).toBeVisible();
  await page.keyboard.press('i');
  await expect(dialog(page)).toHaveAccessibleName('Ansel');
  await close(page);
  await stopWalk(page);

  await ledger(page);
  await button(page, 'Recover stone').click();
  await split(page, 3);
  await grow(page, ['Brook bed', 'Meadow bed']);
  await button(page, 'Harvest Brook bed').click();
  await button(page, 'Harvest Meadow bed').click();
  await mill(page, 2);
  await button(page, 'Survey a site').click();
  await button(page, 'Build granary').click();
  await time(page, 14.1);
  await ledger(page);
  await button(page, 'Store flour').click();
  await expect(dialog(page).getByLabel('Winter reserve')).toHaveText('6 / 6');
  await close(page);

  await travel(page, cave.name);
  await walk(page, 'w', 'z', cave.z + 6.6, -1);
  await walk(page, 'a', 'x', cave.x - 3.05, -1);
  await interact(page, 'Gather limestone');
  await button(page, 'Take 3 stone').click();
  await expect(button(page, 'Take 3 stone')).toBeDisabled();
  await close(page);
  await stopWalk(page);
  await restoreFarm(page, larchFarm);
  await expect.poll(async () => (await stats(page)).settlement.people.map((p) => p.name)).toContain('Mara');
  await ledger(page);
  await grow(page, ['Larchfold · lower bed', 'Meadow bed']);
  await dialog(page).getByLabel('Ripe bed for courier').selectOption({ label: 'Larchfold · lower bed' });
  await button(page, 'Send courier').click();
  await expect.poll(async () => (await stats(page)).farm.delivery?.worker).toBe('mara');
  await expect(button(page, 'Harvest Larchfold · lower bed')).toBeDisabled();
  await time(page, 36);
  await expect
    .poll(async () => (await stats(page)).settlement.people.find((p) => p.id === 'mara')?.label)
    .toMatch(/Carrying grain/);
  await time(page, 180);
  await expect.poll(async () => (await stats(page)).farm.campaign.deliveries).toBe(1);
  await button(page, 'Harvest Meadow bed').click();
  await mill(page, 2);
  await close(page);

  await marketDoor(page);
  await button(page, 'Sell flour').click();
  await button(page, 'Sell flour').click();
  await button(page, 'Buy the cut lens').click();
  await expect(button(page, 'Buy the cut lens')).toBeDisabled();
  await close(page);
  await stopWalk(page);
  await travel(page, overlook.name);
  await walk(page, 'w', 'z', overlook.z + 2.49, -1);
  await interact(page, 'Read the survey chart');
  await expect(dialog(page).getByText(/first ring to the fir/)).toBeVisible();
  await close(page);
  await stopWalk(page);
  await travel(page, cave.name);
  await walk(page, 'w', 'z', cave.z - 1.42, -1);
  await walk(page, 'a', 'x', cave.x - 0.75, -1);
  await interact(page, 'Read the grotto note');
  await close(page);
  await walk(page, 'd', 'x', cave.x + 0.46, 1);
  await interact(page, 'Inspect the survey rings');
  await button(page, 'Try the latch').click();
  await expect(dialog(page).getByRole('status')).toContainText('drawer stays shut');
  for (const [dial, count] of [
    [1, 2],
    [2, 1],
    [3, 2],
  ]) {
    for (let i = 0; i < count; i++)
      await dialog(page)
        .getByRole('button', { name: new RegExp('^Turn ring ' + dial) })
        .click();
  }
  await button(page, 'Try the latch').click();
  await expect(dialog(page).getByText(/drawer is open/)).toBeVisible();
  await close(page);
  await stopWalk(page);

  await travel(page, cave.name);
  await walk(page, 'w', 'z', cave.z + 6.6, -1);
  await walk(page, 'a', 'x', cave.x - 3.05, -1);
  await interact(page, 'Gather limestone');
  await button(page, 'Take 3 stone').click();
  await close(page);
  await stopWalk(page);
  // The ridge is reachable from the northern rest, even before its restoration.
  await button(page, 'Campaign journal').click();
  await button(page, 'Find Restore the observatory').click();
  await button(page, 'Explore on foot').click();
  await walk(page, 'w', 'z', observatory.z + 4.65, -1);
  await interact(page, 'Inspect the observatory');
  await button(page, 'Restore the observatory').click();
  await time(page, 16.1);
  await expect(dialog(page).getByText(/lens is set/)).toBeVisible();
  await close(page);
  await walk(page, 'w', 'z', observatory.z + 1.72, -1);
  await stopWalk(page);

  await travel(page, larchFarm.name);
  await walk(page, 'a', 'x', larchFarm.x - 4.2, -1);
  await walk(page, 'w', 'z', larchFarm.z + 5.32, -1);
  await interact(page, 'Gather larch logs');
  await button(page, 'Take 3 logs').click();
  await close(page);
  await stopWalk(page);
  await ledger(page);
  await split(page, 3);
  await grow(page, ['Larchfold · lower bed', 'Larchfold · upper bed', 'Brook bed', 'Meadow bed']);
  for (const field of ['Larchfold · lower bed', 'Larchfold · upper bed', 'Brook bed', 'Meadow bed'])
    await button(page, 'Harvest ' + field).click();
  await mill(page, 4);
  await close(page);
  await marketDoor(page);
  await button(page, 'Sell flour').click();
  await button(page, 'Sell flour').click();
  await button(page, 'Buy limestone').click();
  await button(page, 'Buy limestone').click();
  await close(page);
  await stopWalk(page);
  await restoreFarm(page, ridgeFarm);
  await ledger(page);
  await grow(page, ['High Meadow · lower bed']);
  await button(page, 'Harvest High Meadow · lower bed').click();
  await close(page);
  await marketDoor(page);
  await button(page, 'Fulfil trade contract').click();
  await close(page);
  await stopWalk(page);
  await button(page, 'Campaign journal').click();
  await expect(dialog(page).getByLabel('Completed objectives')).toHaveText('8 / 8');
  await expect(dialog(page).getByText(/valley is alive again/)).toBeVisible();
  expect((await stats(page)).settlement.errors).toEqual([]);
  expect(errors).toEqual([]);

  await page.reload();
  await button(page, 'Enter valley').click();
  await button(page, 'Campaign journal').click();
  await expect(dialog(page).getByLabel('Completed objectives')).toHaveText('8 / 8');
  await close(page);
  await button(page, 'Switch language').click();
  await expect(page.getByRole('button', { name: 'Registrul fermei' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Intră în vale' }).click();
  await page.getByRole('button', { name: 'Jurnalul campaniei' }).click();
  await expect(dialog(page).getByLabel('Obiective îndeplinite')).toHaveText('8 / 8');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ro');
  await close(page);
  await page.setViewportSize({ width: 1024, height: 640 });
  await button(page, 'Registrul fermei').click();
  await expect(dialog(page).getByText('4 măsuri de grâu → 3 saci de făină')).toBeVisible();
  expect(await dialog(page).evaluate((panel) => panel.scrollWidth - panel.clientWidth)).toBeLessThan(2);
});

test('walks across the new stone bridge and sees winter snow in a review state', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?review=1');
  await button(page, 'Enter valley').click();
  await page.evaluate(() => window.valleyReview!.climate(2480));
  await travel(page, stonebridge.name);
  await walk(page, 'w', 'x', stonebridge.west - 1.15, -1);
  expect((await stats(page)).visit.z).toBeCloseTo(stonebridge.z, 1);
  expect((await stats(page)).calendar.season).toBe('Winter');
  expect(errors).toEqual([]);
});

test('cares for the flock, weaves wool inside Larchfold and trades the finished cloth', async ({ page }) => {
  await page.goto('/?review=1');
  await page.waitForFunction(() => window.valleyReview?.stats().loaded);
  const seed = (await stats(page)).farm;
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem('flock-spec-setup')) return;
    sessionStorage.setItem('flock-spec-setup', '1');
    localStorage.setItem(
      'forgotten-valley.farm.v1',
      JSON.stringify({
        version: 2,
        ...seed,
        stock: { ...seed.stock, grain: 4 },
        campaign: { ...seed.campaign, inheritance: true, farms: [0, null] },
      }),
    );
  }, seed);
  await page.reload();
  await button(page, 'Enter valley').click();
  await page.evaluate(() => window.valleyReview!.settlementHour(5.31));
  await travel(page, 'The meadow barn');
  await walk(page, 'w', 'z', 16.95, 1);
  await walk(page, 'a', 'x', 34.56, 1);
  await walk(page, 'w', 'z', 31.25, 1);
  await walk(page, 'a', 'x', 36.73, 1);
  await interact(page, 'Tend the flock');
  await button(page, 'Feed and brush the sheep').click();
  await time(page, 18.1);
  expect((await stats(page)).farm.stock).toMatchObject({ grain: 3, wool: 2 });
  await close(page);
  await stopWalk(page);

  await travel(page, larchFarm.name);
  await walk(page, 'w', 'z', larchFarm.z + 0.25, -1);
  await walk(page, 'd', 'x', larchFarm.x + 0.88, 1);
  await interact(page, 'Use the Larchfold loom');
  await button(page, 'Weave 2 wool').click();
  await time(page, 16.1);
  expect((await stats(page)).farm.stock).toMatchObject({ wool: 0, cloth: 1 });
  await close(page);
  await stopWalk(page);
  await marketDoor(page);
  await button(page, 'Sell wool cloth').click();
  expect((await stats(page)).farm.campaign.coins).toBe(8);
  expect((await stats(page)).farm.stock.cloth).toBe(0);
});

test('resumes a walk on the normal page after reload at 1024 × 640', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.goto('/');
  await button(page, 'Enter valley').click();
  await travel(page, stonebridge.name);
  await page.keyboard.down('w');
  await page.waitForTimeout(1400);
  await page.keyboard.up('w');
  await page.reload();
  await button(page, 'Enter valley').click();
  await expect(button(page, 'Return to strategy')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('forgotten-valley.journey.v1')!));
  expect(saved.view.id).toBe(stonebridge.id);
  expect(saved.walk.place).toBe('valley');
  expect(saved.walk.z).toBeCloseTo(stonebridge.z, 1);
  expect(saved.walk.x).toBeLessThan(stonebridge.east);
  await stopWalk(page);
  await expect(page.getByText(stonebridge.name, { exact: true })).toBeVisible();
});
