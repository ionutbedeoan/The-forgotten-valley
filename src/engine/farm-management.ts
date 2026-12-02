import { Group } from 'three';
import {
  advanceFarm,
  applyOrder,
  farmProblem,
  farmStorage,
  granaryCost,
  hasFarmJobs,
  keepFarm,
  type FarmProgress,
  type Order,
} from '../world/farm-economy';
import { createFarmFields } from '../world/farm-fields';
import { createGranary } from '../world/granary';
import { granarySize, type GranarySite } from '../world/field-sites';
import { surveyGranary, type Survey } from '../world/granary-placement';
import type { ValleyNavigation } from '../world/navigation';
import {
  applyCampaignOrder,
  campaignProblem,
  districtOpen,
  scopeOpen,
  type CampaignOrder,
} from '../world/campaign';
import { deliveryProblem, deliveryTimes, planDelivery, type Worker } from '../world/delivery';
import type { GroundPoint } from '../world/barn-site';

export class FarmManagement {
  readonly group = new Group();
  private readonly fields = createFarmFields();
  private readonly granary = createGranary();
  private progress: FarmProgress;
  private shadowPhase = -1;
  private shownAt = 0;
  private savedAt = 0;
  active = false;
  candidate: Survey | null = null;

  constructor(
    private nav: ValleyNavigation,
    private routes: Parameters<typeof surveyGranary>[3],
    private changed: (farm: FarmProgress) => void,
    private environment: (site: GranarySite | undefined) => void,
    private shadow: () => void,
  ) {
    this.group.add(this.fields.group, this.granary.group);
    this.progress = farmStorage();
    const saved = this.progress.granary;
    if (saved) {
      const { x, z } = saved.site;
      const { site } = surveyGranary(x, z, nav, routes);
      if (site) this.progress.granary = { ...saved, site };
      else {
        this.progress.stock.timber += granaryCost.timber;
        this.progress.stock.stone += granaryCost.stone;
        this.progress.stock.flour += saved.flour;
        this.progress.granary = null;
        const job = this.progress.delivery;
        if (job?.collected && !job.delivered) {
          if (this.progress.time >= deliveryTimes(job).leave) this.progress.stock.flour += 3;
          else this.progress.stock.grain += 4;
        }
        this.progress.delivery = null;
      }
    }
    this.environment(this.progress.granary?.site);
    this.publish();
    this.render(0);
  }

  get state() {
    return this.progress;
  }

  roof(x: number, z: number) {
    const b = this.progress.granary;
    return b?.readyAt === null &&
      Math.abs(x - b.site.x) < granarySize.width / 2 + 0.63 &&
      Math.abs(z - b.site.z) < granarySize.depth / 2 + 0.69
      ? b.site.floor + 4.4
      : -Infinity;
  }

  survey(x: number, z: number) {
    this.candidate = surveyGranary(x, z, this.nav, this.routes);
    this.granary.showSurvey(this.candidate);
    return this.candidate;
  }

  cancelSurvey() {
    this.candidate = null;
    this.granary.showSurvey(null);
  }

  order(action: Exclude<Order, { type: 'build' }> | { type: 'build' }) {
    const command: Order | undefined =
      action.type === 'build' ? this.candidate?.site && { type: 'build', site: this.candidate.site } : action;
    if (!command) return this.candidate?.reason ?? 'Choose a site in the meadow.';
    const problem = farmProblem(this.progress, command);
    if (problem) return problem;
    this.progress = applyOrder(this.progress, command);
    if (command.type === 'build') {
      this.cancelSurvey();
      this.environment(this.progress.granary?.site);
    }
    this.shadow();
    this.publish();
  }

  campaign(order: CampaignOrder) {
    const problem = campaignProblem(this.progress, order);
    if (problem) return problem;
    this.progress = applyCampaignOrder(this.progress, order);
    this.publish();
  }
  dispatch(bed: number, worker: { id: Worker; from: GroundPoint } | undefined) {
    const problem = deliveryProblem(this.progress, bed);
    if (problem) return problem;
    if (!worker) return 'The courier is getting ready.';
    const job = planDelivery(
      this.nav,
      bed,
      worker.id,
      worker.from,
      this.progress.granary!.site,
      this.progress.time,
    );
    if (!job) return 'The courier could not find a clear route.';
    this.progress = { ...this.progress, delivery: job };
    this.publish();
  }

  private publish() {
    this.save();
    this.shownAt = this.progress.time;
    this.changed(this.progress);
  }

  save() {
    this.savedAt = this.progress.time;
    keepFarm(this.progress);
  }

  advance(seconds: number, immediate = false) {
    const old = this.progress;
    this.progress = advanceFarm(old, seconds);
    if (
      old.stock !== this.progress.stock ||
      old.granary !== this.progress.granary ||
      !!old.delivery !== !!this.progress.delivery ||
      old.crops.some((crop) => crop !== null && crop > old.time && crop <= this.progress.time) ||
      old.campaign.farms.some((_, i) => districtOpen(old, i) !== districtOpen(this.progress, i)) ||
      scopeOpen(old) !== scopeOpen(this.progress) ||
      immediate
    ) {
      this.publish();
    } else {
      if (this.progress.time - this.savedAt >= 2.5) this.save();
      if (this.progress.time - this.shownAt >= (hasFarmJobs(this.progress) ? 0.25 : 0.9)) {
        this.shownAt = this.progress.time;
        this.changed(this.progress);
      }
    }
  }

  render(wind: number) {
    this.fields.update(this.progress, wind);
    const phase = this.granary.update(this.progress);
    if (phase !== this.shadowPhase) {
      this.shadowPhase = phase;
      this.shadow();
    }
  }
  setClimate(night: number, snow: number) {
    this.fields.setClimate(night, snow);
  }
}
