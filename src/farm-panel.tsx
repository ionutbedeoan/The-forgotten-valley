import { useEffect, useRef, useState } from 'react';
import { Check, Hammer, MapPin, PackageCheck, X } from 'lucide-react';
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
import type { Translate } from './locale';
import { districtOpen } from './world/campaign';
import { deliveryPose, deliveryProblem, deliveryTimes } from './world/delivery';

type FarmOrder = Exclude<Order, { type: 'build' }>;
const waiting = (deadline: number, farm: FarmProgress) => Math.max(1, Math.ceil(deadline - farm.time)) + ' s';

export function FarmLedger({
  farm,
  order,
  survey,
  visit,
  notice,
  dispatch,
  t,
}: {
  farm: FarmProgress;
  order: (order: FarmOrder) => void;
  survey: () => void;
  visit: () => void;
  notice: string;
  dispatch: (bed: number) => void;
  t: Translate;
}) {
  const { stock, granary } = farm;
  const amount = granary?.flour ?? 0;
  const [selectedBed, selectBed] = useState(0);
  const ripe = farm.crops.flatMap((deadline, i) => (deadline !== null && deadline <= farm.time ? [i] : []));
  const dispatchBed = ripe.includes(selectedBed) ? selectedBed : ripe[0];
  const delivery = farm.delivery;
  const deliveryIssue = deliveryProblem(farm, dispatchBed);
  function button(label: string, action: FarmOrder) {
    const disabled = farmProblem(farm, action);
    return (
      <button disabled={!!disabled} title={disabled ? t(disabled) : undefined} onClick={() => order(action)}>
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
                <Check size={16} /> {t('Winter reserve stocked')}
              </>
            ) : (
              t('Winter reserve')
            )}
          </strong>
          <small>{t('Sow wheat, mill grain and store 6 flour in a meadow granary.')}</small>
        </div>
        <output aria-label={t('Winter reserve')}>
          {Math.min(amount, ration)} / {ration}
        </output>
      </div>
      <dl className="farm-stock" aria-label={t('Farm inventory')}>
        {(Object.keys(stockLabels) as (keyof typeof stockLabels)[])
          .filter(
            (id) =>
              (id !== 'wool' && id !== 'cloth') ||
              farm.campaign.flockAgainAt > 0 ||
              stock.wool > 0 ||
              stock.cloth > 0,
          )
          .map((id) => (
            <div key={id}>
              <dt>{t(stockLabels[id])}</dt>
              <dd>{stock[id]}</dd>
            </div>
          ))}
      </dl>
      <ul className="farm-work">
        {beds.map((bed, i) => {
          if (bed.district !== undefined && !districtOpen(farm, bed.district)) return null;
          const crop = farm.crops[i];
          return (
            <li key={bed.id}>
              <span>
                <strong>{t(bed.name)}</strong>
                <small>
                  {crop === null
                    ? t('2 seed → 6 grain')
                    : crop > farm.time
                      ? t('Growing') + ' · ' + waiting(crop, farm)
                      : t('Ready to harvest')}
                </small>
              </span>
              {crop === null
                ? button(t('Sow') + ' ' + t(bed.name), { type: 'sow', bed: i })
                : button(t('Harvest') + ' ' + t(bed.name), { type: 'harvest', bed: i })}
            </li>
          );
        })}
        <li>
          <span>
            <strong>{t('Watermill')}</strong>
            <small>
              {farm.milling === null
                ? t('4 grain → 3 flour')
                : t('Grinding') + ' · ' + waiting(farm.milling, farm)}
            </small>
          </span>
          {button(t('Mill grain'), { type: 'mill' })}
        </li>
        <li>
          <span>
            <strong>{t('Woodpile')}</strong>
            <small>
              {farm.sawing === null
                ? t('1 log → 4 timber')
                : t('Splitting') + ' · ' + waiting(farm.sawing, farm)}
            </small>
          </span>
          {button(t('Split a log'), { type: 'split' })}
        </li>
        <li>
          <span>
            <strong>{t('Fieldstone')}</strong>
            <small>{t(farm.recoveredStone ? 'Stone collected' : 'Recover 3 stone from the meadow')}</small>
          </span>
          {button(t('Recover stone'), { type: 'salvage' })}
        </li>
        <li>
          <span>
            <strong>{t('Granary')}</strong>
            <small>
              {!granary
                ? t('8 timber and 5 stone')
                : granary.readyAt !== null
                  ? t('Building') + ' · ' + waiting(granary.readyAt, farm)
                  : amount + ' / ' + granarySize.capacity + ' ' + t('flour in storage')}
            </small>
          </span>
          {!granary ? (
            <button onClick={survey}>{t('Survey a site')}</button>
          ) : (
            button(t('Store flour'), { type: 'store' })
          )}
        </li>
      </ul>
      {granary?.readyAt === null && (
        <section className="farm-courier" aria-label={t('Harvest courier')}>
          <strong>
            <PackageCheck size={16} /> {t('Harvest courier')}
          </strong>
          {delivery ? (
            <div className="courier-progress">
              <span>
                {t(delivery.worker === 'mara' ? 'Mara' : delivery.worker === 'petru' ? 'Petru' : 'Reto')} ·{' '}
                {t(deliveryPose(delivery, farm.time).label)}
              </span>
              <small>{waiting(deliveryTimes(delivery).home, farm)}</small>
            </div>
          ) : ripe.length ? (
            <div className="courier-progress">
              <select
                aria-label={t('Ripe bed for courier')}
                value={dispatchBed}
                onChange={(event) => selectBed(Number(event.target.value))}
              >
                {ripe.map((i) => (
                  <option key={i} value={i}>
                    {t(beds[i].name)}
                  </option>
                ))}
              </select>
              <button
                className="site-action"
                disabled={!!deliveryIssue}
                title={deliveryIssue ? t(deliveryIssue) : undefined}
                onClick={() => dispatch(dispatchBed)}
              >
                {t('Send courier')}
              </button>
            </div>
          ) : (
            <small>{t('Sow a bed and wait for the wheat to ripen.')}</small>
          )}
        </section>
      )}
      <div className="farm-actions">
        <button onClick={visit}>
          <MapPin size={15} /> {t('Go to the wheat fields')}
        </button>
        {notice && <small role="status">{t(notice)}</small>}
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
  t,
}: {
  farm: FarmProgress;
  candidate: Survey;
  select: (x: number, z: number) => void;
  build: () => void;
  close: () => void;
  note: string;
  t: Translate;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => cancel.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  const enough = farm.stock.timber >= granaryCost.timber && farm.stock.stone >= granaryCost.stone;
  return (
    <section className="note build-tray" aria-label={t('Granary survey')}>
      <div className="note-line">
        <span className="micro">
          <Hammer size={13} /> {t('Construction')}
        </span>
        <button ref={cancel} aria-label={t('Cancel survey')} onClick={close}>
          <X size={16} />
        </button>
      </div>
      <h2>{t('Site the granary')}</h2>
      <p>{t('Click a spot in the meadow or choose a survey point.')}</p>
      <div className="survey-sites">
        {surveyedSites.map(({ name, x, z }) => (
          <button
            key={name}
            aria-pressed={x === candidate.x && z === candidate.z}
            onClick={() => select(x, z)}
          >
            {t(name)}
          </button>
        ))}
      </div>
      <p className={candidate.site ? 'survey-valid' : 'survey-invalid'} role="status">
        {t(candidate.reason ?? 'A dry, level site with an open approach.')}
      </p>
      <p>{t(note || (enough ? '8 timber · 5 stone' : 'Gather 8 timber and 5 stone in the Farm ledger.'))}</p>
      <button className="primary" disabled={!candidate.site || !enough} onClick={build}>
        <Hammer size={16} /> {t('Build granary')}
      </button>
    </section>
  );
}
