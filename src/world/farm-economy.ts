import { beds, buildDistrict, granarySize, type GranarySite } from './field-sites';
import { districtOpen, newCampaign, readCampaign, type Campaign } from './campaign';
import { cropSeconds } from './calendar';
import { deliveryTimes, readDelivery, type Delivery } from './delivery';

export const farmKey = 'forgotten-valley.farm.v1';
export const durations = { crop: 24, mill: 9, timber: 8, granary: 14 } as const;
export const granaryCost = { timber: 8, stone: 5 } as const;
export const ration = 6;
export const stockLabels = {
  seeds: 'Seed',
  grain: 'Grain',
  flour: 'Flour',
  logs: 'Logs',
  timber: 'Timber',
  stone: 'Stone',
  wool: 'Wool',
  cloth: 'Wool cloth',
};
type Stock = Record<keyof typeof stockLabels, number>;
type Building = { site: GranarySite; readyAt: number | null; flour: number };

export interface FarmProgress {
  time: number;
  stock: Stock;
  crops: (number | null)[];
  planted: (number | null)[];
  milling: number | null;
  sawing: number | null;
  recoveredStone: boolean;
  granary: Building | null;
  campaign: Campaign;
  delivery: Delivery | null;
}

export type Order =
  | { type: 'sow' | 'harvest'; bed: number }
  | { type: 'mill' | 'split' | 'salvage' | 'store' }
  | { type: 'build'; site: GranarySite };

export function startingFarm(): FarmProgress {
  return {
    time: 0,
    stock: { seeds: 4, grain: 0, flour: 0, logs: 3, timber: 5, stone: 3, wool: 0, cloth: 0 },
    crops: beds.map(() => null),
    planted: beds.map(() => null),
    milling: null,
    sawing: null,
    recoveredStone: false,
    granary: null,
    campaign: newCampaign(),
    delivery: null,
  };
}

export function advanceFarm(previous: FarmProgress, seconds: number): FarmProgress {
  if (!Number.isFinite(seconds) || seconds <= 0) return previous;
  const time = previous.time + seconds;
  const milled = previous.milling !== null && previous.milling <= time;
  const split = previous.sawing !== null && previous.sawing <= time;
  const building = previous.granary;
  const built = building?.readyAt != null && building.readyAt <= time;
  const next: FarmProgress = {
    ...previous,
    time,
    stock:
      milled || split
        ? {
            ...previous.stock,
            flour: previous.stock.flour + (milled ? 3 : 0),
            timber: previous.stock.timber + (split ? 4 : 0),
          }
        : previous.stock,
    milling: milled ? null : previous.milling,
    sawing: split ? null : previous.sawing,
    granary: built && building ? { ...building, readyAt: null } : building,
  };
  if (previous.delivery) {
    const work = { ...previous.delivery },
      when = deliveryTimes(work);
    if (!work.collected && time >= when.collect) {
      if (next.crops[work.bed] == null) {
        next.delivery = null;
        return next;
      }
      harvest(next, work.bed);
      next.stock.grain -= 4;
      work.collected = true;
    }
    if (!work.delivered && time >= when.deliver) {
      const bin = next.granary;
      const sacks = bin?.readyAt === null ? Math.min(3, granarySize.capacity - bin.flour) : 0;
      if (bin && sacks > 0) next.granary = { ...bin, flour: bin.flour + sacks };
      next.stock = { ...next.stock, flour: next.stock.flour + 3 - sacks };
      next.campaign = { ...next.campaign, deliveries: next.campaign.deliveries + 1 };
      work.delivered = true;
    }
    next.delivery = time >= when.home ? null : work;
  }
  const c = next.campaign;
  const wool = c.flockReadyAt !== null && time >= c.flockReadyAt;
  const cloth = c.loomReadyAt !== null && time >= c.loomReadyAt;
  if (wool || cloth) {
    next.stock = {
      ...next.stock,
      wool: next.stock.wool + (wool ? 2 : 0),
      cloth: next.stock.cloth + (cloth ? 1 : 0),
    };
    next.campaign = {
      ...c,
      flockReadyAt: wool ? null : c.flockReadyAt,
      loomReadyAt: cloth ? null : c.loomReadyAt,
    };
  }
  return next;
}

function harvest(next: FarmProgress, bed: number) {
  next.stock = { ...next.stock, seeds: next.stock.seeds + 2, grain: next.stock.grain + 6 };
  next.crops = next.crops.map((value, i) => (i === bed ? null : value));
  next.planted = next.planted.map((value, i) => (i === bed ? null : value));
  const district = beds[bed].district;
  if (district !== undefined)
    next.campaign = {
      ...next.campaign,
      harvests: next.campaign.harvests.map((count, i) => count + Number(i === district)),
    };
}

export function farmProblem(farm: FarmProgress, action: Order): string | undefined {
  const { stock, granary } = farm;
  switch (action.type) {
    case 'sow':
      if (!beds[action.bed] || farm.crops[action.bed] !== null) return 'That bed is already planted.';
      if (beds[action.bed].district !== undefined && !districtOpen(farm, beds[action.bed].district!))
        return 'Restore this farm before sowing.';
      if (stock.seeds < 2) return 'Sowing a bed takes 2 seed.';
      return;
    case 'harvest': {
      if (farm.delivery?.bed === action.bed && !farm.delivery.collected)
        return 'A courier is harvesting this bed.';
      const finish = farm.crops[action.bed];
      if (finish == null || finish > farm.time) return 'The wheat needs more time.';
      return;
    }
    case 'mill':
      if (farm.delivery) {
        const job = deliveryTimes(farm.delivery);
        if (farm.time < job.leave && farm.time + durations.mill > job.mill)
          return 'The mill is reserved for the courier.';
      }
      if (farm.milling !== null) return 'A batch is already at the mill.';
      if (stock.grain < 4) return 'The mill takes 4 grain per batch.';
      return;
    case 'split':
      if (farm.sawing !== null) return 'The carpenter is working on a log.';
      if (stock.logs < 1) return 'The log pile is empty.';
      return;
    case 'salvage':
      return farm.recoveredStone ? 'The fieldstone pile has been cleared.' : undefined;
    case 'build':
      if (granary) return 'The farm already has a granary.';
      if (stock.timber < granaryCost.timber || stock.stone < granaryCost.stone)
        return 'A granary needs 8 timber and 5 stone.';
      return;
    case 'store':
      if (!granary || granary.readyAt !== null) return 'Finish the granary first.';
      if (granary.flour === granarySize.capacity) return 'The granary is full.';
      if (stock.flour < 1) return 'Mill a batch of flour first.';
      return;
  }
}

export function applyOrder(farm: FarmProgress, action: Order): FarmProgress {
  if (farmProblem(farm, action)) return farm;
  const stock = { ...farm.stock };
  const next = { ...farm, stock };
  switch (action.type) {
    case 'sow':
      stock.seeds -= 2;
      next.crops = farm.crops.map((value, i) =>
        i === action.bed ? farm.time + cropSeconds(farm.time) : value,
      );
      next.planted = farm.planted.map((value, i) => (i === action.bed ? farm.time : value));
      break;
    case 'harvest':
      harvest(next, action.bed);
      break;
    case 'mill':
      stock.grain -= 4;
      next.milling = farm.time + durations.mill;
      break;
    case 'split':
      stock.logs--;
      next.sawing = farm.time + durations.timber;
      break;
    case 'salvage':
      stock.stone += 3;
      next.recoveredStone = true;
      break;
    case 'build':
      stock.timber -= granaryCost.timber;
      stock.stone -= granaryCost.stone;
      next.granary = { site: action.site, readyAt: farm.time + durations.granary, flour: 0 };
      break;
    case 'store': {
      const building = farm.granary!;
      const stored = Math.min(stock.flour, granarySize.capacity - building.flour);
      stock.flour -= stored;
      next.granary = { ...building, flour: building.flour + stored };
      break;
    }
  }
  return next;
}

export function hasFarmJobs(state: FarmProgress) {
  return (
    state.milling !== null ||
    state.sawing !== null ||
    state.granary?.readyAt != null ||
    state.delivery !== null ||
    state.campaign.flockReadyAt !== null ||
    state.campaign.loomReadyAt !== null ||
    state.crops.some((crop) => crop !== null && crop > state.time)
  );
}

const whole = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const number = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

export function readFarm(source: string | null): FarmProgress {
  const initial = startingFarm();
  try {
    const saved = JSON.parse(source ?? 'null');
    if (
      (saved?.version !== 1 && saved?.version !== 2) ||
      !number(saved.time, 0, 1e9) ||
      typeof saved.recoveredStone !== 'boolean'
    )
      return initial;
    const ready = (value: unknown, duration: number): value is number | null =>
      value === null || number(value, 0, saved.time + duration + 0.01);
    const stock: Stock = { ...initial.stock };
    for (const key of Object.keys(stockLabels) as (keyof Stock)[]) {
      const amount = saved.stock?.[key];
      if (amount == null && (key === 'cloth' || key === 'wool')) continue;
      if (!whole(amount, 0, 1e7)) return initial;
      stock[key] = amount;
    }
    if (
      !Array.isArray(saved.crops) ||
      (saved.crops.length !== beds.length && !(saved.version === 1 && saved.crops.length === 2)) ||
      saved.crops.some((value: unknown) => !ready(value, 42)) ||
      !ready(saved.milling, durations.mill) ||
      !ready(saved.sawing, durations.timber)
    )
      return initial;
    if (saved.granary !== null) {
      const site = saved.granary?.site;
      const store = saved.granary;
      if (
        !site ||
        !number(site.x, buildDistrict.west, buildDistrict.east) ||
        !number(site.z, buildDistrict.north, buildDistrict.south) ||
        !number(site.floor, -3, 15) ||
        !number(site.footing, 0, 1.8) ||
        !ready(store.readyAt, durations.granary) ||
        !whole(store.flour, 0, granarySize.capacity) ||
        (store.readyAt !== null && store.flour !== 0)
      )
        return initial;
    }
    const crops = beds.map((_, i) => saved.crops[i] ?? null) as (number | null)[];
    const planted = crops.map((finish, i) =>
      finish === null
        ? null
        : number(saved.planted?.[i], 0, Math.min(saved.time, finish - 0.1))
          ? saved.planted[i]
          : Math.max(0, finish - durations.crop),
    );
    return advanceFarm(
      {
        time: saved.time,
        stock,
        crops,
        planted,
        milling: saved.milling,
        sawing: saved.sawing,
        recoveredStone: saved.recoveredStone,
        granary: saved.granary,
        campaign: readCampaign(saved.campaign, saved.time),
        delivery: readDelivery(saved.delivery, saved.time),
      },
      Number.EPSILON,
    );
  } catch {
    return initial;
  }
}

export function farmStorage() {
  try {
    return readFarm(localStorage.getItem(farmKey));
  } catch {
    return startingFarm();
  }
}

export function keepFarm(state: FarmProgress) {
  try {
    localStorage.setItem(farmKey, JSON.stringify({ version: 2, ...state }));
  } catch {
    /* The same farm stays playable for this session. */
  }
}
