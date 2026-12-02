import { beds, buildDistrict, granarySize, type GranarySite } from './field-sites';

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
};
type Stock = Record<keyof typeof stockLabels, number>;
type Building = { site: GranarySite; readyAt: number | null; flour: number };

export interface FarmProgress {
  time: number;
  stock: Stock;
  crops: (number | null)[];
  milling: number | null;
  sawing: number | null;
  recoveredStone: boolean;
  granary: Building | null;
}

export type Order =
  | { type: 'sow' | 'harvest'; bed: number }
  | { type: 'mill' | 'split' | 'salvage' | 'store' }
  | { type: 'build'; site: GranarySite };

export function startingFarm(): FarmProgress {
  return {
    time: 0,
    stock: { seeds: 4, grain: 0, flour: 0, logs: 3, timber: 5, stone: 3 },
    crops: beds.map(() => null),
    milling: null,
    sawing: null,
    recoveredStone: false,
    granary: null,
  };
}

export function advanceFarm(previous: FarmProgress, seconds: number): FarmProgress {
  if (!Number.isFinite(seconds) || seconds <= 0) return previous;
  const time = previous.time + seconds;
  const milled = previous.milling !== null && previous.milling <= time;
  const split = previous.sawing !== null && previous.sawing <= time;
  const building = previous.granary;
  const built = building?.readyAt != null && building.readyAt <= time;
  return {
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
}

export function farmProblem(farm: FarmProgress, action: Order): string | undefined {
  const { stock, granary } = farm;
  switch (action.type) {
    case 'sow':
      if (!beds[action.bed] || farm.crops[action.bed] !== null) return 'That bed is already planted.';
      if (stock.seeds < 2) return 'Sowing a bed takes 2 seed.';
      return;
    case 'harvest': {
      const finish = farm.crops[action.bed];
      if (finish == null || finish > farm.time) return 'The wheat needs more time.';
      return;
    }
    case 'mill':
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
      next.crops = farm.crops.map((value, i) => (i === action.bed ? farm.time + durations.crop : value));
      break;
    case 'harvest':
      stock.seeds += 2;
      stock.grain += 6;
      next.crops = farm.crops.map((value, i) => (i === action.bed ? null : value));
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
    if (saved?.version !== 1 || !number(saved.time, 0, 1e9) || typeof saved.recoveredStone !== 'boolean')
      return initial;
    const ready = (value: unknown, duration: number): value is number | null =>
      value === null || number(value, 0, saved.time + duration + 0.01);
    if (
      Object.keys(initial.stock).some((item) => !whole(saved.stock?.[item], 0, 1e7)) ||
      !Array.isArray(saved.crops) ||
      saved.crops.length !== beds.length ||
      saved.crops.some((value: unknown) => !ready(value, durations.crop)) ||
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
    return advanceFarm(
      {
        time: saved.time,
        stock: saved.stock,
        crops: saved.crops,
        milling: saved.milling,
        sawing: saved.sawing,
        recoveredStone: saved.recoveredStone,
        granary: saved.granary,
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
    localStorage.setItem(farmKey, JSON.stringify({ version: 1, ...state }));
  } catch {
    /* The same farm stays playable for this session. */
  }
}
