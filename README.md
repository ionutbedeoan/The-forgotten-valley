# The Forgotten Valley

A peaceful, single-player alpine settlement game in development. Explore a 200 × 240 m valley from a strategy camera or on foot. Follow the river from the working farmyard and its watermill past Millrace Falls to Glasswater Tarn and the surveyor’s rest.

## Run locally

Use Node.js 24 and npm. From this directory run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. WebGL2 and hardware acceleration are required. The installed app serves its artwork, fonts and sounds locally. There are no accounts or remote game services.

Run `npm run build` and `npm run preview` to play the production build.

## Controls

Select **Enter valley**. Move with WASD, the arrow keys or a left drag. Scroll to zoom, right-drag to rotate and tilt, or turn with Q/E. R returns to the overlook. The bottom-right arrows visit eleven viewpoints. Select a landmark pin for its field note. **M** opens a relief map with six stops. H toggles the interface. Esc closes the active dialog or field note, restores the interface or opens the pause menu.

Visit **The hay meadow** from the viewpoint arrows, then select the farmhouse or its pin. **Enter farmhouse** takes you through the door. Inside, use WASD or the arrow keys to walk and drag to look. Walk back through the doorway or choose **Leave farmhouse** to return to the same strategy view.

Select **The watermill** on the relief map, inspect the mill and choose **Walk to the watermill**. Cross the timber bridge on foot and continue through the open door. Walk back to the east bank or choose **Leave watermill** to restore the previous strategy view.

Select **The meadow barn**, inspect its marker and choose **Walk the farmyard** to start by the farmhouse door. **F** starts a walk from the active viewpoint and returns to the saved strategy camera. **J** opens the settlement journal. Look toward a nearby resident or animal and press **I** to speak or observe.

Press **B** for the **Farm ledger**. Sow the two wheat beds, harvest grain and mill it in batches of four. Split a log and collect fieldstone for the granary. Choose **Survey a site**, place the footprint on a clear terrace and confirm **Build granary**. Store six flour to stock the winter reserve. The browser saves the farm and unfinished work. Choose **Go to the wheat fields** and press **F** to walk the meadow and explore the finished granary.

Settings hold three graphics tiers, three lighting conditions, river ambience and an optional frame counter. The graphics, lighting and audio preferences persist in this browser.

## Verification

| Command | Purpose |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | Strict TypeScript, static checks and world invariants |
| `npm run test:browser` | Playwright launches local Chrome and starts Vite if needed |
| `npm run capture -- current medium` | Six fixed browser views, title, HUD and diagnostics |
| `npm run capture:river` | A browser recording of the moving cascade |
| `npm run capture:farmhouse` | Exterior, doorway, interior and return screenshots, with camera data |
| `npm run capture:north` | The relief map, Glasswater Tarn, trail and surveyor’s rest |
| `npm run capture:watermill` | The surveyed crossing, flume, bucket wheel and mill interior |
| `npm run capture:settlers` | The farmyard walk, barn, livestock pen, journal and miller |
| `npm run capture:farm` | Wheat growth, site survey, construction, interior and winter reserve |
| `npm run benchmark` | Three presets at overlook, falls and meadow |
| `npm run benchmark -- --north` | Three presets at the tarn and the surveyor’s rest |
| `npm run benchmark -- --stability` | 15 minutes of navigated rendering and settings changes |

Capture and benchmark scripts expect a running server. `VALLEY_URL` chooses dev or preview. `BROWSER_CHANNEL=msedge` selects Edge. In PowerShell, set environment variables with `$env:VALLEY_URL='http://127.0.0.1:4173'`.

See [progress](docs/PROGRESS.md), [The First Settlers](docs/SETTLERS.md), [test results](docs/TEST_REPORT.md), [performance](docs/PERFORMANCE.md), [visual review](docs/VISUAL_REVIEW.md), [asset sources](docs/ASSETS.md) and [roadmap](docs/ROADMAP.md).
