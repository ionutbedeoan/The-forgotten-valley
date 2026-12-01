# North Reach

The strategy camera now covers 200 × 240 m, up from 150 × 150 m. It can reach 90 m farther north and 25 m farther to either side. The eastern path stays on dry ground past Millrace Falls and follows the river to Glasswater Tarn. A side path leads to an old timber landing. The main path climbs to the surveyor’s rest, marked by a bench and stone cairn.

Open the relief map with **M** or the map button. The gold ring shows the current camera target. Select any of the four stops with a mouse or keyboard. The tarn and rest have their own viewpoints and field notes. First-person exploration still takes place in the farmhouse.

## Visual review

All nine private reference images were inspected before implementation. The review used the shoreline planting and rock placement in `game_14.jpg` and the forest spacing and shade in `game_84.jpg`. Project screenshots from both rounds were compared with the references. The first round exposed a wet section of path, an obstructed view of the landing and a bare distant slope behind the bench. The second round moved the path above the bank, added reeds and small flowers, and reframed the rest to look downstream across the valley. The landing, bench and cairn are original 3D meshes using local materials credited in [the asset register](ASSETS.md).

| Browser view | First round | Final round |
| --- | --- | --- |
| Glasswater Tarn | [Tarn](../evidence/north-reach/first/tarn.jpg) | [Tarn](../evidence/north-reach/release/tarn.jpg) |
| Surveyor’s rest | [Rest](../evidence/north-reach/first/lookout.jpg) | [Rest](../evidence/north-reach/release/lookout.jpg) |
| North trail | — | [Trail](../evidence/north-reach/release/trail.jpg) |
| Relief map | — | [Map](../evidence/north-reach/release/map.jpg) |
| Farmhouse return | — | [Farmhouse](../evidence/north-reach/release/farmhouse.jpg) |

## Verification

The production build passed TypeScript and ESLint checks, nine world tests and ten Playwright tests each in Chrome and Edge. The new tests cover keyboard selection from the map, both new field notes, the return to the farmhouse, movement past the old boundary and clamping at the new northern edge.

A separate Chrome playthrough at 1024 × 640 used the normal production entry point with animated transitions. It opened the map with M, dismissed it with Escape, selected the tarn with Enter, inspected its field note and returned through the farmhouse interior with no browser errors.

## Rendering performance

Chrome with integrated Radeon graphics at 1366 × 768 recorded 12 seconds per viewpoint after 120 warm-up frames. Wind and water animation stayed active. All three runs completed without browser errors.

| Preset | Tarn FPS · p95 frame time | Rest FPS · p95 frame time |
| --- | ---: | ---: |
| [Low](../evidence/north-reach/low-1366.json) | 60.0 · 16.8 ms | 60.0 · 16.9 ms |
| [Medium](../evidence/north-reach/medium-1366.json) | 60.0 · 16.8 ms | 60.0 · 16.9 ms |
| [Ultra](../evidence/north-reach/ultra-1366.json) | 47.8 · 33.4 ms | 59.8 · 16.9 ms |

To reproduce the screenshots and measurements, run the production preview and point `VALLEY_URL` at it. Use `npm run capture:north` and `npm run benchmark -- --north`.
