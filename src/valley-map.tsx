import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { farmSite } from './world/farm-site';
import { millSite } from './world/mill-site';
import { barn } from './world/barn-site';
import { heightAt, pathDistance, riverCenter, riverDistance } from './world/land';
import {
  cave,
  larchFarm,
  market,
  observatory,
  overlook,
  ridgeFarm,
  stonebridge,
  tarn,
  valleyBounds,
} from './world/valley-layout';
import type { Translate } from './locale';

const width = 288;
const height = 280;
const { west, east, north, south } = valleyBounds;
const districts = [
  {
    label: 'Northern trail',
    sites: [
      { ...overlook, view: 'north-rest' },
      { ...tarn, view: 'tarn' },
      { ...observatory, view: observatory.id },
    ],
  },
  {
    label: 'Millrace and homestead',
    sites: [
      { x: riverCenter(-32), z: -32, name: 'Millrace Falls', view: 'river' },
      { ...millSite, view: 'mill' },
      { x: farmSite.x, z: farmSite.z, name: 'The farmhouse', view: 'farm' },
      { ...barn, view: 'barn' },
    ],
  },
  {
    label: 'Lower valley',
    sites: [
      { ...larchFarm, view: larchFarm.id },
      { ...market, view: market.id },
      { ...ridgeFarm, view: ridgeFarm.id },
      { ...cave, view: cave.id },
      { ...stonebridge, view: stonebridge.id },
    ],
  },
];
const destinations = districts.flatMap((d) => d.sites);
let relief: ImageData | undefined;

function survey(context: CanvasRenderingContext2D) {
  if (relief) return relief;
  const image = context.createImageData(width, height);
  const elevations = new Float32Array(width * height);
  for (let py = 0; py < height; py++) {
    const z = north + ((py + 0.5) / height) * (south - north);
    for (let px = 0; px < width; px++) {
      const x = west + ((px + 0.5) / width) * (east - west);
      elevations[py * width + px] = heightAt(x, z);
    }
  }
  for (let py = 0; py < height; py++) {
    const z = north + ((py + 0.5) / height) * (south - north);
    for (let px = 0; px < width; px++) {
      const x = west + ((px + 0.5) / width) * (east - west);
      const index = py * width + px,
        offset = index * 4;
      const level = elevations[index];
      const left = elevations[px === 0 ? index : index - 1];
      const up = elevations[py === 0 ? index : index - width];
      const shade = Math.max(-13, Math.min(20, (left + up - level * 2) * 13));
      const upland = Math.min(62, Math.max(0, level) * 1.27);
      const band = Math.floor(level / 3);
      const contour = band !== Math.floor(left / 3) || band !== Math.floor(up / 3) ? -16 : 0;
      const shore = riverDistance(x, z);
      const path = pathDistance(x, z) < 1;
      const bridge =
        (Math.abs(z - millSite.z) < 1 && x > millSite.bridgeStart && x < millSite.bridgeEnd) ||
        (Math.abs(z - stonebridge.z) < stonebridge.halfWidth && x > stonebridge.west && x < stonebridge.east);
      const warm = upland + shade + contour;
      const color = bridge
        ? [177, 144, 96]
        : shore < 0
          ? [64, 106, 109]
          : path
            ? [208, 180, 122]
            : [81 + warm, 107 + warm, 75 + warm];
      image.data.set([...color, 255], offset);
    }
  }
  relief = image;
  return image;
}

function position(x: number, z: number) {
  return { left: ((x - west) / (east - west)) * 100 + '%', top: ((z - north) / (south - north)) * 100 + '%' };
}

export function ValleyMap({
  current,
  visit,
  t,
}: {
  current: { x: number; z: number };
  visit: (view: string) => void;
  t: Translate;
}) {
  const map = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const context = map.current?.getContext('2d');
    if (context) context.putImageData(survey(context), 0, 0);
  }, []);
  return (
    <>
      <div className="survey-layout">
        <div className="valley-map">
          <canvas ref={map} width={width} height={height} aria-hidden="true" />
          <span className="map-north" aria-hidden="true">
            ↑ N
          </span>
          <span className="map-scale" aria-hidden="true">
            50 m
          </span>
          <span
            className="map-location"
            style={position(current.x, current.z)}
            aria-label={t('Current camera position')}
            role="img"
          />
          {destinations
            .filter((destination) => destination.view !== 'observatory')
            .map((destination) => (
              <button
                key={destination.view}
                type="button"
                aria-hidden="true"
                tabIndex={-1}
                className={'map-beacon' + (active === destination.view ? ' active' : '')}
                style={position(destination.x, destination.z)}
                title={t(destination.name)}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => visit(destination.view)}
              />
            ))}
        </div>
        <div className="survey-destinations">
          {districts.map((district) => (
            <section key={district.label} aria-label={t(district.label)}>
              <h3>{t(district.label)}</h3>
              {district.sites.map(({ name, view }) => (
                <button
                  key={view}
                  onClick={() => visit(view)}
                  onMouseEnter={() => setActive(view)}
                  onMouseLeave={() => setActive(undefined)}
                  onFocus={() => setActive(view)}
                  onBlur={() => setActive(undefined)}
                >
                  <MapPin size={13} aria-hidden="true" />
                  {t(name)}
                </button>
              ))}
            </section>
          ))}
        </div>
      </div>
      <p className="map-caption">{t('The gold ring marks your view. Select a place to move the camera.')}</p>
    </>
  );
}
