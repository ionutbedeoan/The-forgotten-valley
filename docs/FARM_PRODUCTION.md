# Farm production

The first playable milestone of Chapter IV is the winter flour reserve. Press **B** or select the wheat icon to open the Farm ledger. Two cultivated beds sit between the river and the east trail, with short footpaths leading to each bed. Select **The wheat fields** for a view of the watermill, bridge and meadow. Press **F** there to start on the meadow trail.

| Work | Inputs | Result | Play time |
|---|---|---|---:|
| Sow and harvest a bed | 2 seed | 6 grain and 2 seed | 24 s |
| Run a mill batch | 4 grain | 3 flour | 9 s |
| Split a log | 1 log | 4 timber | 8 s |
| Recover fieldstone | The meadow stone pile | 3 stone | Immediate |
| Build the granary | 8 timber and 5 stone | A store with room for 18 flour | 14 s |

Store 6 flour in the completed granary to reach the milestone. Order costs are paid when work starts. Field, mill, timber and construction work can run concurrently. The ledger, crops, work in progress, site and inventory save locally in the current browser. Timers progress while the valley is open for play and stop in the pause menu.

## Granary placement

Choose **Survey a site** from the ledger. Click the ground for a custom site or choose one of the two surveyed terraces. Preview the footprint and confirm the build. The survey checks the stream buffer, field edges, roads, resident paths, obstacles and the approach to the doorway. The base follows the measured grade. The timber frame appears during construction, then the slate roof and ventilated plank walls. The finished building has a walkable central aisle and side shelves that fill with sacks as flour is stored.

## Visual review

The browser shots were compared against the nine local visual references. The terrace views in `game_29.jpg` and `game_73.jpg` guided the spacing between structures, paths and growing areas. The first pass gave the granary a near-black front and made mature wheat difficult to distinguish from the soil. The revised pass uses separate slate courses, more visible timber grain and shaded detail, thicker stands of golden wheat, and paths that connect both beds to the meadow trail. The granary uses the valley's existing scanned oak, rubble and slate and original geometry.

The current milestone supports one granary and two wheat beds. Ledger orders drive production while the settlers continue their existing daily schedules.

## Verification

The 17 world tests cover order costs, time gates, concurrent work, save validation, placement, collision and storage capacity. The browser scenarios continue work after reloading mid-build, reject a footprint selected directly over wheat, follow the meadow trail into the finished room, test the back wall and run a timber order on the production clock at 1024 × 640.

A separate 1024 × 640 Chrome playthrough used the normal game clock. It paused without advancing work, reloaded mid-construction, harvested both beds, milled two batches and stocked six flour in 42.1 seconds of farm work. The browser logged zero errors.

TypeScript, ESLint, the production build and all 18 Playwright scenarios passed in the Chrome and Edge verification runs. The final build also completed the Chrome capture route without browser errors.

The final Chrome capture sampled the completed granary and both mature fields on Medium at 1366 × 768 with integrated Radeon graphics. The last 240 frames averaged 60.0 FPS with 16.8 ms p95, 195 draw calls and 1,318,986 triangles. [Capture diagnostics](../evidence/farm-production/final/capture.json)

[Field and granary](../evidence/farm-production/final/fields.jpg) · [Construction](../evidence/farm-production/final/construction.jpg) · [Interior](../evidence/farm-production/final/interior.jpg) · [Ledger](../evidence/farm-production/final/ledger.jpg)
