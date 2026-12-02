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
    if (!hasFarmJobs(this.progress)) return;
    const old = this.progress;
    this.progress = advanceFarm(old, seconds);
    if (
      old.stock !== this.progress.stock ||
      old.granary !== this.progress.granary ||
      old.crops.some((crop) => crop !== null && crop > old.time && crop <= this.progress.time) ||
      immediate
    ) {
      this.publish();
    } else {
      if (this.progress.time - this.savedAt >= 1) this.save();
      if (this.progress.time - this.shownAt >= 0.25) {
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
}
