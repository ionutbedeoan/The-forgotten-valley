import { useEffect, useRef } from 'react';
import { farmSite } from './world/farm-site';
import { millSite } from './world/mill-site';
import { barn } from './world/barn-site';
import { heightAt, pathDistance, riverCenter, riverDistance } from './world/land';
import { overlook, tarn, valleyBounds } from './world/valley-layout';

const width = 216;
const height = 259;
const { west, east, north, south } = valleyBounds;
const destinations = [
  { ...overlook, view: 'north-rest' },
  { ...tarn, view: 'tarn' },
  { x: riverCenter(-32), z: -32, name: 'Millrace Falls', view: 'river' },
  { ...millSite, view: 'mill' },
  { x: farmSite.x, z: farmSite.z, name: 'The farmhouse', view: 'farm' },
  { ...barn, view: 'barn' },
];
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
      const bridge = Math.abs(z - millSite.z) < 1 && x > millSite.bridgeStart && x < millSite.bridgeEnd;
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
}: {
  current: { x: number; z: number };
  visit: (view: string) => void;
}) {
  const map = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = map.current?.getContext('2d');
    if (context) context.putImageData(survey(context), 0, 0);
  }, []);
  return (
    <>
      <div className="valley-map">
        <canvas ref={map} width={width} height={height} aria-hidden="true" />
        <span className="map-north" aria-hidden="true">
          ↑ N
        </span>
        <span className="map-scale" aria-hidden="true">
          25 m
        </span>
        <span
          className="map-location"
          style={position(current.x, current.z)}
          aria-label="Current camera position"
          role="img"
        />
        {destinations.map((destination) => (
          <button
            key={destination.view}
            className={
              'map-stop' +
              ((destination.x > 8 && destination.view !== 'barn') || destination.view === 'mill'
                ? ' from-right'
                : '')
            }
            style={position(destination.x, destination.z)}
            onClick={() => visit(destination.view)}
          >
            <i aria-hidden="true" />
            <span>{destination.name}</span>
          </button>
        ))}
      </div>
      <p className="map-caption">The gold ring marks your view. Select a place to move the camera.</p>
    </>
  );
}
