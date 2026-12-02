import { views, type View } from './camera';
import type { VisitMemory } from './building-visit';
import { valleyBounds } from '../world/valley-layout';

const key = 'forgotten-valley.journey.v1';
export interface Journey {
  view: View;
  walk?: VisitMemory;
}

function between(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function readJourney(source: string | null): Journey | undefined {
  try {
    const raw = JSON.parse(source ?? 'null');
    const view = raw?.view;
    const preset = views.find((v) => v.id === view?.id);
    if (
      !view ||
      !preset ||
      !between(view.x, valleyBounds.west, valleyBounds.east) ||
      !between(view.z, valleyBounds.north, valleyBounds.south) ||
      !between(view.radius, 7, 98) ||
      !between(view.pitch, 0.12, 1.12) ||
      !between(view.yaw, -1e5, 1e5)
    )
      return;
    const journey: Journey = {
      view: { ...preset, x: view.x, z: view.z, radius: view.radius, pitch: view.pitch, yaw: view.yaw },
    };
    const walk = raw.walk;
    if (
      walk &&
      ['valley', 'farmhouse', 'watermill'].includes(walk.place) &&
      between(walk.x, valleyBounds.west, valleyBounds.east) &&
      between(walk.z, valleyBounds.north, valleyBounds.south) &&
      between(walk.yaw, -1e5, 1e5) &&
      between(walk.pitch, -1.03, 1.03)
    )
      journey.walk = { place: walk.place, x: walk.x, z: walk.z, yaw: walk.yaw, pitch: walk.pitch };
    return journey;
  } catch {
    return;
  }
}

export function journeyStorage() {
  try {
    return readJourney(localStorage.getItem(key));
  } catch {
    return;
  }
}
export function storeJourney(journey: Journey) {
  try {
    localStorage.setItem(key, JSON.stringify(journey));
  } catch {
    /* The session remains playable. */
  }
}
