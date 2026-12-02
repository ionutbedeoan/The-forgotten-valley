# Millrace watermill

The mill sits on the west bank downstream of the cascade, at X −19 m, Z −21.2 m. The bridge connects the east-bank meadow trail to the mill threshold. The dry bridge and single milling room share a 2.64 m walking level. The wooden headrace takes water above the falls, passes it over a bucket wheel, and returns it through a narrow stone-lined tailrace.

The mill uses original 3D geometry with the [existing licensed scans](ASSETS.md) for oak, masonry and slate. Its masonry shell carries a weathered timber gable and individual slate courses. The wheel has oak spokes and buckets. Inside, the milling bench holds rotating spur gears, a runner stone and a grain hopper. An open door, two windows and a hanging lantern light the room. Movement collides with the rails, jambs, open door and furnishing footprints.

## Browser visual review

All nine private references were reviewed before work began. The shoreline planting and structure silhouettes in `game_14.jpg` and `game_29.jpg` informed the site and framing. `game_58.jpg` informed the contrast between the doorway, roof overhang and warm interior. Four browser views of the blockout verified the sightlines and scale. The detailed rounds widened canopy clearance to keep branches out of the building and wheel, exposed the plank floor, gave the milling bench actual gears, and replaced evenly spaced highlights in the headrace with the river’s ripple texture.

| View | Browser capture |
| --- | --- |
| Survey blockout | [Blockout](../evidence/watermill/blockout/2.jpg) |
| First milling room pass | [Interior before lighting and canopy corrections](../evidence/watermill/detail/room.jpg) |
| Bridge and cascade | [Exterior](../evidence/watermill/final/millrace.jpg) |
| Waterwheel and headrace | [Wheel](../evidence/watermill/final/wheel.jpg) |
| Walkable bridge | [East bank](../evidence/watermill/final/bridge.jpg) |
| Milling room and gear detail | [Room](../evidence/watermill/final/room.jpg) · [Millstones](../evidence/watermill/final/millstone.jpg) |
| Map | [Valley map](../evidence/watermill/final/map.jpg) |

Open the map with **M**, select **The watermill**, then inspect the mill and choose **Walk to the watermill**. Use **WASD** or the arrow keys to walk and drag to look. Walk back across the bridge or choose **Leave watermill** to restore the exact strategy camera. Reduced motion skips the camera travel and holds the wheel at rest.

## Verification

The production build passed TypeScript, ESLint, eleven world tests and twelve browser scenarios each in Chrome and Edge. The new browser scenarios cover map selection from the keyboard, live wheel movement, approach, rail and machinery collision, walking the entire route in both directions, and exact camera restoration with and without reduced motion. The existing farmhouse, northern trail, missing-asset and WebGL recovery scenarios passed in both browsers.

A separate playthrough used the normal production entry point with animations enabled and no review fixture. Chrome on integrated Radeon at 1366 × 768 and Medium averaged 58.5 FPS in the strategy view and 60.0 FPS at eye level on the bridge and in the room. Each sample ran for eight seconds after 96 warm-up frames. The 95th percentile frame times ranged from 16.9 to 17.0 ms. The playthrough returned across the bridge without browser errors. [Raw measurements](../evidence/watermill/final/medium-1366.json)

Run the production preview and set `VALLEY_URL` to its address. Use `npm run capture:watermill` to reproduce the map, exterior, bridge and interior screenshots.
