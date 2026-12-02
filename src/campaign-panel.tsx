import {
  ArrowRight,
  Check,
  Circle,
  Coins,
  Compass,
  Mountain,
  ScrollText,
  Sunrise,
  Wheat,
} from 'lucide-react';
import { calendarAt } from './world/calendar';
import {
  campaignMilestones,
  campaignProblem,
  dialGlyphs,
  districtCost,
  districtOpen,
  observatoryCost,
  scopeOpen,
  type CampaignOrder,
  type Offer,
} from './world/campaign';
import type { FarmProgress } from './world/farm-economy';
import type { Encounter } from './world/region-sites';
import type { Translate } from './locale';

const chartClue =
  'Set the first ring to the fir by the spring. Set the second to the river that carried the timber down to the valley.';
const grottoClue =
  'The last ring follows the light that held its place above the pass all night. Mark the star and the drawer will open.';
function SurveyNotes({ farm, t }: { farm: FarmProgress; t: Translate }) {
  const c = farm.campaign;
  if (!c.northChart && !c.caveNote) return null;
  return (
    <details className="survey-notes">
      <summary>{t('Saved survey notes')}</summary>
      {c.northChart && <p>{t(chartClue)}</p>}
      {c.caveNote && <p>{t(grottoClue)}</p>}
    </details>
  );
}

export function SeasonReadout({ time, t }: { time: number; t: Translate }) {
  const { day, hour, season, weather } = calendarAt(time);
  const clock =
    String(Math.floor(hour)).padStart(2, '0') + ':' + String(Math.floor((hour % 1) * 60)).padStart(2, '0');
  return (
    <span className="calendar-chip" aria-label={t('Valley calendar')}>
      <span>
        {t(season)} · {t('Day')} {day} · {clock}
      </span>
      <small>{t(weather)}</small>
    </span>
  );
}

export function CampaignJournal({
  farm,
  travel,
  t,
}: {
  farm: FarmProgress;
  travel: (view: string) => void;
  t: Translate;
}) {
  const entries = campaignMilestones(farm);
  const next = entries.findIndex((entry) => !entry.done);
  const count = entries.filter((entry) => entry.done).length;
  return (
    <div className="campaign-journal">
      <div className="campaign-intro">
        {next < 0 ? (
          <>
            <Check size={17} />
            <p>
              {t(
                'The valley is alive again. The roads are open and both farms can keep supplying the market.',
              )}
            </p>
          </>
        ) : (
          <>
            <ScrollText size={17} />
            <p>{t('Follow the survey your grandfather left behind.')}</p>
          </>
        )}
        <output aria-label={t('Completed objectives')}>
          {count} / {entries.length}
        </output>
      </div>
      <ol className="campaign-steps">
        {entries.map((entry, i) => (
          <li key={entry.name} data-current={i === next || undefined}>
            {entry.done ? <Check size={15} /> : i === next ? <Compass size={15} /> : <Circle size={12} />}
            <span>
              <strong>{t(entry.name)}</strong>
              {i === next && <small>{t(entry.help)}</small>}
            </span>
            <button
              aria-label={t('Find') + ' ' + t(entry.name)}
              title={t('Go to viewpoint')}
              onClick={() => travel(entry.view)}
            >
              <ArrowRight size={16} />
            </button>
          </li>
        ))}
      </ol>
      <SurveyNotes farm={farm} t={t} />
    </div>
  );
}

const offers: { id: Offer; name: string; terms: string }[] = [
  { id: 'flour', name: 'Sell flour', terms: '3 flour → 6 coins' },
  { id: 'grain', name: 'Sell grain', terms: '4 grain → 3 coins' },
  { id: 'cloth', name: 'Sell wool cloth', terms: '1 cloth → 8 coins' },
  { id: 'wood', name: 'Buy larch logs', terms: '3 coins → 3 logs' },
  { id: 'stone', name: 'Buy limestone', terms: '3 coins → 3 stone' },
  { id: 'lens', name: 'Buy the cut lens', terms: '12 coins → 1 cut lens' },
  { id: 'contract', name: 'Fulfil trade contract', terms: '6 flour and 2 timber → 19 coins' },
];

export function SitePanel({
  site,
  farm,
  action,
  rest,
  notice,
  t,
}: {
  site: Encounter;
  farm: FarmProgress;
  action: (order: CampaignOrder) => void;
  rest: () => void;
  notice: string;
  t: Translate;
}) {
  const c = farm.campaign;
  function button(label: string, order: CampaignOrder) {
    const problem = campaignProblem(farm, order);
    return (
      <button
        className="site-action"
        disabled={!!problem}
        title={problem ? t(problem) : undefined}
        onClick={() => action(order)}
      >
        {t(label)}
      </button>
    );
  }
  function remaining(deadline: number) {
    return Math.max(1, Math.ceil(deadline - farm.time)) + ' s';
  }
  let content;
  switch (site) {
    case 'inheritance':
      content = (
        <>
          <p>
            {t(
              'The house is yours now. Make enough flour to see the village through winter. When the loft is full, follow the road south. The abandoned fields at Larchfold still hold good soil.',
            )}
          </p>
          <p>
            {t(
              'I left one chart above the tarn and another under the limestone. Together they point to the observatory.',
            )}
          </p>
          <button className="site-action" onClick={rest}>
            <Sunrise size={16} />
            {t('Rest until morning')}
          </button>
        </>
      );
      break;
    case 'northChart':
      content = (
        <>
          <p>{t('Surveyor’s chart')}</p>
          <blockquote>{t(chartClue)}</blockquote>
          <p>
            {t(
              'A smaller note once travelled with this chart. Look for it inside the limestone grotto on the lower road.',
            )}
          </p>
        </>
      );
      break;
    case 'caveNote':
      content = (
        <>
          <blockquote>{t(grottoClue)}</blockquote>
          <p>{t('The chart above the tarn tells you how to set the first two rings.')}</p>
        </>
      );
      break;
    case 'dial':
      content = c.solved ? (
        <p className="site-success">
          <Check size={16} />
          {t('The drawer is open. The plans show where to fit the cut lens in the mountain observatory.')}
        </p>
      ) : (
        <>
          <p>{t('Turn each ring to match the survey notes, then try the latch.')}</p>
          <div className="survey-dials">
            {c.dials.map((dial, i) => (
              <button
                key={i}
                onClick={() => action({ type: 'turn', dial: i })}
                aria-label={t('Turn ring') + ' ' + (i + 1) + ' · ' + t(dialGlyphs[dial])}
              >
                <span>
                  {t('Ring')} {i + 1}
                </span>
                <strong>{t(dialGlyphs[dial])}</strong>
              </button>
            ))}
          </div>
          <button className="site-action" onClick={() => action({ type: 'solve' })}>
            {t('Try the latch')}
          </button>
          <SurveyNotes farm={farm} t={t} />
        </>
      );
      break;
    case 'market':
      content = (
        <>
          {!c.inheritance && (
            <p className="site-hint">{t('Read the inheritance letter to open the market account.')}</p>
          )}
          <div className="trade-stock">
            <span>
              <Coins size={16} />
              {c.coins} {t('coins')}
            </span>
            <span>
              <Wheat size={14} />
              {farm.stock.flour} {t('flour')} · {farm.stock.grain} {t('grain')}
            </span>
          </div>
          <ul className="trade-offers">
            {offers.map(({ id, name, terms }) => (
              <li key={id}>
                <small>{t(terms)}</small>
                {button(name, { type: 'trade', offer: id })}
              </li>
            ))}
          </ul>
        </>
      );
      break;
    case 'wood':
    case 'stone': {
      const logs = site === 'wood';
      const deadline = logs ? c.woodAt : c.stoneAt;
      content = (
        <>
          <p>
            {t(
              logs
                ? 'The woodlot supplies three seasoned logs at a time.'
                : 'Gather three pieces of limestone from the loose scree.',
            )}
          </p>
          {farm.time < deadline && (
            <p>
              {t('Supplies return in')} {remaining(deadline)}
            </p>
          )}
          {button(logs ? 'Take 3 logs' : 'Take 3 stone', { type: 'gather', supply: logs ? 'logs' : 'stone' })}
        </>
      );
      break;
    }
    case 'flock':
      content = (
        <>
          <p>
            {t(
              'Bring one scoop of grain and brush the flock. Reto will gather loose wool once the sheep have settled.',
            )}
          </p>
          {c.flockReadyAt !== null ? (
            <p>
              {t('Tending the flock')} · {remaining(c.flockReadyAt)}
            </p>
          ) : farm.time < c.flockAgainAt ? (
            <p>
              {t('The flock is resting')} · {remaining(c.flockAgainAt)}
            </p>
          ) : (
            button('Feed and brush the sheep', { type: 'flock' })
          )}
        </>
      );
      break;
    case 'loom':
      content = (
        <>
          <p>{t('Spin and weave the wool into cloth. Klara buys finished bolts at the market.')}</p>
          <p>
            {farm.stock.wool} {t('wool')} · {farm.stock.cloth} {t('cloth')}
          </p>
          {c.loomReadyAt !== null ? (
            <p>
              {t('Weaving')} · {remaining(c.loomReadyAt)}
            </p>
          ) : (
            button('Weave 2 wool', { type: 'weave' })
          )}
        </>
      );
      break;
    case 'larch':
    case 'ridge': {
      const index = site === 'larch' ? 0 : 1,
        cost = districtCost[index],
        ready = c.farms[index];
      const command = { type: 'farm', index } as const;
      const problem = campaignProblem(farm, command);
      content = districtOpen(farm, index) ? (
        <p className="site-success">
          <Check size={16} />
          {t('The farmhouse is ready and the beds are open. Press B to sow wheat.')}
        </p>
      ) : ready !== null ? (
        <p>
          {t('Restoration under way')} · {remaining(ready)}
        </p>
      ) : (
        <>
          <p>
            {t(
              'Clear the fallen stone and rebuild the farmhouse to open two plots and welcome a new resident.',
            )}
          </p>
          <p>
            {cost.timber} {t('timber')} · {cost.stone} {t('stone')}
          </p>
          {problem && <p className="site-hint">{t(problem)}</p>}
          {button('Restore the farm', command)}
        </>
      );
      break;
    }
    case 'observatory': {
      const command = { type: 'observatory' } as const,
        problem = campaignProblem(farm, command);
      content = scopeOpen(farm) ? (
        <p className="site-success">
          <Mountain size={16} />
          {t(
            'The lens is set. You can step inside and see the restored instrument. High Meadow Farm is ready to be reclaimed.',
          )}
        </p>
      ) : c.scopeReadyAt !== null ? (
        <p>
          {t('Restoration under way')} · {remaining(c.scopeReadyAt)}
        </p>
      ) : (
        <>
          <p>
            {t(
              'Your grandfather’s last survey can be finished here. Fit a new lens and rebuild the damaged stonework.',
            )}
          </p>
          <p>
            {observatoryCost.timber} {t('timber')} · {observatoryCost.stone} {t('stone')} · {t('cut lens')}
          </p>
          {problem && <p className="site-hint">{t(problem)}</p>}
          {button('Restore the observatory', command)}
        </>
      );
      break;
    }
  }
  return (
    <div className="site-panel">
      {content}
      {notice && (
        <p role="status" className="site-hint">
          {t(notice)}
        </p>
      )}
    </div>
  );
}
