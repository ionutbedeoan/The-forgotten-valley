import { useEffect, useRef } from 'react';
import { Check, Hammer, MapPin, X } from 'lucide-react';
import {
  farmProblem,
  granaryCost,
  ration,
  stockLabels,
  type FarmProgress,
  type Order,
} from './world/farm-economy';
import { beds, granarySize, surveyedSites } from './world/field-sites';
import type { Survey } from './world/granary-placement';

type FarmOrder = Exclude<Order, { type: 'build' }>;
const waiting = (deadline: number, farm: FarmProgress) => Math.max(1, Math.ceil(deadline - farm.time)) + ' s';

export function FarmLedger({
  farm,
  order,
  survey,
  visit,
  notice,
}: {
  farm: FarmProgress;
  order: (order: FarmOrder) => void;
  survey: () => void;
  visit: () => void;
  notice: string;
}) {
  const { stock, granary } = farm;
  const amount = granary?.flour ?? 0;
  function button(label: string, action: FarmOrder) {
    const disabled = farmProblem(farm, action);
    return (
      <button disabled={!!disabled} title={disabled} onClick={() => order(action)}>
        {label}
      </button>
    );
  }
  return (
    <div className="farm-ledger">
      <div className="farm-goal">
        <div>
          <strong>
            {amount >= ration ? (
              <>
                <Check size={16} /> Winter reserve stocked
              </>
            ) : (
              'Winter reserve'
            )}
          </strong>
          <small>Sow wheat, mill grain and store {ration} flour in a meadow granary.</small>
        </div>
        <output aria-label="Winter reserve">
          {Math.min(amount, ration)} / {ration}
        </output>
      </div>
      <dl className="farm-stock" aria-label="Farm inventory">
        {(Object.keys(stockLabels) as (keyof typeof stockLabels)[]).map((id) => (
          <div key={id}>
            <dt>{stockLabels[id]}</dt>
            <dd>{stock[id]}</dd>
          </div>
        ))}
      </dl>
      <ul className="farm-work">
        {beds.map((bed, i) => {
          const crop = farm.crops[i];
          return (
            <li key={bed.id}>
              <span>
                <strong>{bed.name}</strong>
                <small>
                  {crop === null
                    ? '2 seed → 6 grain'
                    : crop > farm.time
                      ? 'Growing · ' + waiting(crop, farm)
                      : 'Ready to harvest'}
                </small>
              </span>
              {crop === null
                ? button('Sow ' + bed.name, { type: 'sow', bed: i })
                : button('Harvest ' + bed.name, { type: 'harvest', bed: i })}
            </li>
          );
        })}
        <li>
          <span>
            <strong>Watermill</strong>
            <small>
              {farm.milling === null ? '4 grain → 3 flour' : 'Grinding · ' + waiting(farm.milling, farm)}
            </small>
          </span>
          {button('Mill grain', { type: 'mill' })}
        </li>
        <li>
          <span>
            <strong>Woodpile</strong>
            <small>
              {farm.sawing === null ? '1 log → 4 timber' : 'Splitting · ' + waiting(farm.sawing, farm)}
            </small>
          </span>
          {button('Split a log', { type: 'split' })}
        </li>
        <li>
          <span>
            <strong>Fieldstone</strong>
            <small>{farm.recoveredStone ? 'Stone collected' : 'Recover 3 stone from the meadow'}</small>
          </span>
          {button('Recover stone', { type: 'salvage' })}
        </li>
        <li>
          <span>
            <strong>Granary</strong>
            <small>
              {!granary
                ? '8 timber and 5 stone'
                : granary.readyAt !== null
                  ? 'Building · ' + waiting(granary.readyAt, farm)
                  : amount + ' / ' + granarySize.capacity + ' flour in storage'}
            </small>
          </span>
          {!granary ? (
            <button onClick={survey}>Survey a site</button>
          ) : (
            button('Store flour', { type: 'store' })
          )}
        </li>
      </ul>
      <div className="farm-actions">
        <button onClick={visit}>
          <MapPin size={15} /> Go to the wheat fields
        </button>
        {notice && <small role="status">{notice}</small>}
      </div>
    </div>
  );
}

export function BuildTray({
  farm,
  candidate,
  select,
  build,
  close,
  note,
}: {
  farm: FarmProgress;
  candidate: Survey;
  select: (x: number, z: number) => void;
  build: () => void;
  close: () => void;
  note: string;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => cancel.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  const enough = farm.stock.timber >= granaryCost.timber && farm.stock.stone >= granaryCost.stone;
  return (
    <section className="note build-tray" aria-label="Granary survey">
      <div className="note-line">
        <span className="micro">
          <Hammer size={13} /> Construction
        </span>
        <button ref={cancel} aria-label="Cancel survey" onClick={close}>
          <X size={16} />
        </button>
      </div>
      <h2>Site the granary</h2>
      <p>Click a spot in the meadow or choose a survey point.</p>
      <div className="survey-sites">
        {surveyedSites.map(({ name, x, z }) => (
          <button
            key={name}
            aria-pressed={x === candidate.x && z === candidate.z}
            onClick={() => select(x, z)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className={candidate.site ? 'survey-valid' : 'survey-invalid'} role="status">
        {candidate.reason ?? 'A dry, level site with an open approach.'}
      </p>
      <p>{note || (enough ? '8 timber · 5 stone' : 'Gather 8 timber and 5 stone in the Farm ledger.')}</p>
      <button className="primary" disabled={!candidate.site || !enough} onClick={build}>
        <Hammer size={16} /> Build granary
      </button>
    </section>
  );
}
