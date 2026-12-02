import type { FarmProgress } from './farm-economy';
import { regionFarms } from './valley-layout';

export const dialGlyphs = ['Fir', 'River', 'Peak', 'Star'] as const;
const cipher = [0, 1, 3];
export const districtCost = [
  { timber: 5, stone: 3 },
  { timber: 8, stone: 6 },
] as const;
export const observatoryCost = { timber: 4, stone: 3 };
export const restorationSeconds = 16;
export const supplySeconds = 40;
export const flockSeconds = 18;
export const weaveSeconds = 16;
export const offerIds = ['flour', 'grain', 'cloth', 'wood', 'stone', 'lens', 'contract'] as const;
export type Offer = (typeof offerIds)[number];

export interface Campaign {
  inheritance: boolean;
  met: boolean;
  caveNote: boolean;
  northChart: boolean;
  solved: boolean;
  dials: number[];
  farms: (number | null)[];
  harvests: number[];
  coins: number;
  sold: number;
  contracts: number;
  deliveries: number;
  lens: boolean;
  scopeReadyAt: number | null;
  woodAt: number;
  stoneAt: number;
  flockReadyAt: number | null;
  flockAgainAt: number;
  loomReadyAt: number | null;
}

export type CampaignOrder =
  | { type: 'inheritance' | 'met' | 'caveNote' | 'northChart' | 'solve' | 'observatory' | 'flock' | 'weave' }
  | { type: 'turn'; dial: number }
  | { type: 'farm'; index: number }
  | { type: 'gather'; supply: 'logs' | 'stone' }
  | { type: 'trade'; offer: Offer };

export function newCampaign(): Campaign {
  return {
    inheritance: false,
    met: false,
    caveNote: false,
    northChart: false,
    solved: false,
    dials: [2, 0, 1],
    farms: [null, null],
    harvests: [0, 0],
    coins: 0,
    sold: 0,
    contracts: 0,
    deliveries: 0,
    lens: false,
    scopeReadyAt: null,
    woodAt: 0,
    stoneAt: 0,
    flockReadyAt: null,
    flockAgainAt: 0,
    loomReadyAt: null,
  };
}

export function districtOpen(farm: FarmProgress, index: number) {
  const ready = farm.campaign.farms[index];
  return ready != null && ready <= farm.time;
}

export function scopeOpen(farm: FarmProgress) {
  const ready = farm.campaign.scopeReadyAt;
  return ready !== null && ready <= farm.time;
}

export function campaignProblem(farm: FarmProgress, order: CampaignOrder): string | undefined {
  const { campaign: c, stock } = farm;
  switch (order.type) {
    case 'inheritance':
    case 'met':
    case 'caveNote':
    case 'northChart':
      return c[order.type] ? 'Already in the journal.' : undefined;
    case 'turn':
      if (c.solved) return 'The survey mechanism is open.';
      if (!Number.isInteger(order.dial) || order.dial < 0 || order.dial > 2) return 'Choose a survey ring.';
      return;
    case 'solve':
      if (c.solved) return 'The survey mechanism is open.';
      if (!c.dials.every((dial, i) => dial === cipher[i]))
        return 'The rings click, but the drawer stays shut.';
      return;
    case 'gather':
      if (farm.time < (order.supply === 'logs' ? c.woodAt : c.stoneAt)) return 'Supplies are being gathered.';
      return;
    case 'flock':
      if (c.flockReadyAt !== null) return 'The flock is feeding.';
      if (farm.time < c.flockAgainAt) return 'Let the flock rest.';
      if (stock.grain < 1) return 'Bring 1 grain for the flock.';
      return;
    case 'weave':
      if (c.loomReadyAt !== null) return 'The loom is already working.';
      if (!districtOpen(farm, 0)) return 'Restore Larchfold to use the loom.';
      if (stock.wool < 2) return 'Weaving takes 2 wool.';
      return;
    case 'farm': {
      const cost = districtCost[order.index];
      if (!cost || c.farms[order.index] !== null) return 'Restoration has already started.';
      if (order.index === 0 && (farm.granary?.flour ?? 0) < 6) return 'Stock the winter reserve first.';
      if (order.index === 1 && !scopeOpen(farm)) return 'Restore the mountain observatory first.';
      if (stock.timber < cost.timber || stock.stone < cost.stone) return 'Gather more timber and stone.';
      return;
    }
    case 'observatory':
      if (c.scopeReadyAt !== null) return 'Restoration has already started.';
      if (!c.northChart || !c.solved) return 'Find the survey chart and open the grotto drawer.';
      if (!c.lens) return 'Bring the cut lens from the market.';
      if (stock.timber < observatoryCost.timber || stock.stone < observatoryCost.stone)
        return 'Gather more timber and stone.';
      return;
    case 'trade':
      if (!c.inheritance) return 'Read the inheritance letter to open the market account.';
      switch (order.offer) {
        case 'flour':
          return stock.flour < 3 ? 'Bring 3 flour to trade.' : undefined;
        case 'grain':
          return stock.grain < 4 ? 'Bring 4 grain to trade.' : undefined;
        case 'cloth':
          return stock.cloth < 1 ? 'Bring a bolt of wool cloth.' : undefined;
        case 'wood':
        case 'stone':
          return c.coins < 3 ? 'You need 3 coins.' : undefined;
        case 'lens':
          if (c.lens)
            return c.scopeReadyAt === null
              ? 'The cut lens is in your inventory.'
              : 'The lens has been fitted to the observatory.';
          return c.coins < 12 ? 'The cut lens costs 12 coins.' : undefined;
        case 'contract':
          if (!districtOpen(farm, 0) || !districtOpen(farm, 1)) return 'Restore both southern farms.';
          return stock.flour < 6 || stock.timber < 2 ? 'The contract needs 6 flour and 2 timber.' : undefined;
      }
  }
}

export function applyCampaignOrder(farm: FarmProgress, order: CampaignOrder): FarmProgress {
  if (campaignProblem(farm, order)) return farm;
  const stock = { ...farm.stock },
    campaign = { ...farm.campaign };
  switch (order.type) {
    case 'inheritance':
    case 'met':
    case 'caveNote':
    case 'northChart':
      campaign[order.type] = true;
      break;
    case 'turn':
      campaign.dials = campaign.dials.map((value, i) =>
        i === order.dial ? (value + 1) % dialGlyphs.length : value,
      );
      break;
    case 'solve':
      campaign.solved = true;
      break;
    case 'gather':
      stock[order.supply] += 3;
      campaign[order.supply === 'logs' ? 'woodAt' : 'stoneAt'] = farm.time + supplySeconds;
      break;
    case 'flock':
      stock.grain--;
      campaign.flockReadyAt = farm.time + flockSeconds;
      campaign.flockAgainAt = farm.time + 88;
      break;
    case 'weave':
      stock.wool -= 2;
      campaign.loomReadyAt = farm.time + weaveSeconds;
      break;
    case 'farm': {
      const cost = districtCost[order.index];
      stock.timber -= cost.timber;
      stock.stone -= cost.stone;
      stock.seeds += 4;
      campaign.farms = campaign.farms.map((value, i) =>
        i === order.index ? farm.time + restorationSeconds : value,
      );
      break;
    }
    case 'observatory':
      stock.timber -= observatoryCost.timber;
      stock.stone -= observatoryCost.stone;
      campaign.scopeReadyAt = farm.time + restorationSeconds;
      break;
    case 'trade':
      switch (order.offer) {
        case 'flour':
          stock.flour -= 3;
          campaign.coins += 6;
          campaign.sold++;
          break;
        case 'grain':
          stock.grain -= 4;
          campaign.coins += 3;
          campaign.sold++;
          break;
        case 'cloth':
          stock.cloth--;
          campaign.coins += 8;
          campaign.sold++;
          break;
        case 'wood':
          campaign.coins -= 3;
          stock.logs += 3;
          break;
        case 'stone':
          campaign.coins -= 3;
          stock.stone += 3;
          break;
        case 'lens':
          campaign.coins -= 12;
          campaign.lens = true;
          break;
        case 'contract':
          stock.flour -= 6;
          stock.timber -= 2;
          campaign.coins += 19;
          campaign.contracts++;
          break;
      }
      break;
  }
  return { ...farm, stock, campaign };
}

export function campaignMilestones(farm: FarmProgress) {
  const c = farm.campaign;
  return [
    {
      done: c.inheritance,
      name: 'Read the inheritance letter',
      view: 'farm',
      help: 'The letter is on the farmhouse table.',
    },
    {
      done: c.met,
      name: 'Meet a resident',
      view: 'barn',
      help: 'Walk towards a resident and press I to speak.',
    },
    {
      done: (farm.granary?.flour ?? 0) >= 6,
      name: 'Fill the winter reserve',
      view: 'fields',
      help: 'Store 6 flour in the meadow granary. Press B for the Farm ledger.',
    },
    {
      done: districtOpen(farm, 0) && c.harvests[0] > 0 && c.deliveries > 0,
      name: 'Bring Larchfold back to life',
      view: regionFarms[0].id,
      help: 'Restore Larchfold. Send a courier from a ripe bed to the mill and granary.',
    },
    {
      done: c.sold > 0,
      name: 'Trade at Stonebridge Market',
      view: 'market',
      help: 'Walk to the stall and sell grain or flour.',
    },
    {
      done: c.caveNote && c.northChart && c.solved,
      name: 'Recover the survey records',
      view: c.northChart ? 'cave' : 'north-rest',
      help: c.northChart
        ? 'Read the note in the grotto and open the three-ring drawer.'
        : 'Find the chart at the surveyor’s rest.',
    },
    {
      done: scopeOpen(farm),
      name: 'Restore the observatory',
      view: 'observatory',
      help: 'Take a cut lens, timber and stone to the ridge.',
    },
    {
      done: districtOpen(farm, 1) && c.harvests[1] > 0 && c.contracts > 0,
      name: 'Reopen the valley trade road',
      view: districtOpen(farm, 1) && c.harvests[1] > 0 ? 'market' : regionFarms[1].id,
      help: 'Harvest High Meadow Farm and fulfil a trade contract.',
    },
  ];
}

export function readCampaign(data: unknown, time: number): Campaign {
  if (!data || typeof data !== 'object') return newCampaign();
  const source = data as Partial<Campaign>;
  const total = (value: unknown) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 1e7 ? value : 0;
  const date = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= time + 88.02 ? value : null;
  return {
    inheritance: source.inheritance === true,
    met: source.met === true,
    caveNote: source.caveNote === true,
    northChart: source.northChart === true,
    solved: source.solved === true,
    dials: newCampaign().dials.map((value, i) =>
      Array.isArray(source.dials) &&
      source.dials[i] >= 0 &&
      source.dials[i] < dialGlyphs.length &&
      Number.isInteger(source.dials[i])
        ? source.dials[i]
        : value,
    ),
    farms: [0, 1].map((i) => date(Array.isArray(source.farms) ? source.farms[i] : null)),
    harvests: [0, 1].map((i) => total(Array.isArray(source.harvests) ? source.harvests[i] : null)),
    coins: total(source.coins),
    sold: total(source.sold),
    contracts: total(source.contracts),
    deliveries: total(source.deliveries),
    lens: source.lens === true,
    scopeReadyAt: date(source.scopeReadyAt),
    woodAt: date(source.woodAt) ?? 0,
    stoneAt: date(source.stoneAt) ?? 0,
    flockReadyAt: date(source.flockReadyAt),
    flockAgainAt: date(source.flockAgainAt) ?? 0,
    loomReadyAt: date(source.loomReadyAt),
  };
}
