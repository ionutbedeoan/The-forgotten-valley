# The First Settlers

The barn sits south of the farmhouse on a shallow terrace. Its side wall spans 9.3 m and the room is 6.7 m deep. Two open stalls face the central stone aisle. Opposite them sit a hay rack and a working bay for the carpenter. The rear doorway opens toward the 11.65 × 10.4 m paddock and its trough. The original boundary was rerouted beside the barn after it crossed the first browser walkthrough. Barn, pen and doorstep are joined by a continuous route.

Choose **The meadow barn** on the map, then **Walk the farmyard**. Start at the farmhouse door and follow the worn track to the barn. **F** switches to the foot camera from a viewpoint and restores the strategy pose after a walk. **M** also locates the player while walking. **I** opens a nearby person’s or animal’s field note, and **J** lists current locations and tasks.

| Resident | Daily work |
| --- | --- |
| Reto, herdsman | Takes hay from the barn, tends the flock and checks the trough before the evening feed. |
| Ansel, miller | Follows the east path and crosses the bridge to work the hopper and millstones. |
| Ivo, carpenter | Shapes joints at the workbench, checks the pen gate and sorts wood in the yard. |
| Clover and Bracken, sheep | Eat hay in the morning, graze in the paddock and return to the stall at dusk. |
| Truffle, pig | Feeds in the second stall, roots in the paddock and walks back in the evening. |

The clock advances one valley hour every 16 real seconds. It pauses with the game. The existing daylight presets are player preferences. The authored schedule uses shared collision geometry to solve paths between destinations, then plays gait and work poses along them. The world and its actors render in the same scene from either camera. The foot controller stays on the terrain, floors or bridge, with collision at walls, exposed water, rails and bodies.

## Visual review

All nine project reference images were inspected before laying out the yard. The reference village cluster and visible low fences in `game_29.jpg` informed the house-to-barn spacing. The grazing scene in `game_43.jpg` guided the perceived scale of the livestock against its surroundings. We reviewed each browser round against those images. The first pass revealed a crossing fence, oversized pasture grass and flat hay ends. The later passes moved the fence, shortened the grass, textured the hay and reviewed the silhouettes and contact shadows at eye level. [First pass](../evidence/settlers/barn-review/stalls.jpg) · [Asset sources](ASSETS.md)

| Browser view | Evidence |
| --- | --- |
| Farmyard and paddock from strategy | [Overview](../evidence/settlers/final/farmyard.jpg) |
| Two stalls and the feed store | [Stalls](../evidence/settlers/final/stalls.jpg) · [Hay](../evidence/settlers/final/hay.jpg) |
| Herdsman and livestock | [Paddock](../evidence/settlers/final/paddock.jpg) |
| Watermill role and the northern shore | [Miller](../evidence/settlers/final/miller.jpg) · [Tarn](../evidence/settlers/final/tarn-on-foot.jpg) |
| Live routines | [Journal](../evidence/settlers/final/journal.jpg) |

Set `VALLEY_URL` to the production preview and run `npm run capture:settlers` to reproduce the frames. The review route sets the hour for consistent positioning. Live play advances from the same clock when the valley opens.

## Verification

The world tests cover clear doorways, barn and paddock boundaries, a footpath from the farm to the northern overlook, and the walkability of every resident’s position across the day. The new browser scenarios walk out of the farmhouse, visit a stall and cross both barn doors, check collision with a sheep, open the animal field note, sample the miller’s commute and work, verify a grazing joint in motion, return the livestock to their stalls and stop the foot camera at the tarn’s shoreline.

The production build passed TypeScript, ESLint, 15 world tests and all 15 Playwright scenarios in both Chrome and Edge. The existing camera, WebGL recovery, farmhouse and mill regressions passed in both browsers.

A separate Chrome playthrough at 1024 × 640 used the normal production page. The journal clock advanced, the map stayed within the viewport, and its destination switch worked while walking. Both camera modes worked without browser errors.

## Rendering performance

Chrome with integrated Radeon graphics at 1366 × 768 sampled eight seconds after 96 warm-up frames in each view. The clock held the midmorning arrangement while skinning, tools, wind and water animated. Both runs logged zero browser errors.

| Preset and view | Mean FPS | p95 / p99 | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: |
| [Low](../evidence/settlers/final/performance-low.json), farmyard | 60.0 | 16.8 / 16.9 ms | 119 | 773,182 |
| Low, on foot in the paddock | 60.0 | 16.8 / 17.0 ms | 94 | 677,830 |
| [Medium](../evidence/settlers/final/performance-medium.json), farmyard | 60.0 | 16.9 / 17.0 ms | 122 | 931,184 |
| Medium, on foot in the paddock | 60.0 | 16.8 / 17.0 ms | 97 | 858,302 |
