# The Forgotten Valley

A peaceful, single-player alpine settlement game in development. Chapter I, *The Living Valley*, opens a 150 × 150 m landscape to a desktop strategy camera. Follow the river to the cascade, find the old trail marker, and visit the abandoned hay meadow.

## Run locally

Use Node.js 24 and npm. From this directory run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. WebGL2 and hardware acceleration are required. The installed app serves its artwork, fonts and sounds locally. There are no accounts or remote game services.

Run `npm run build` and `npm run preview` to play the production build.

## Controls

Select **Enter valley**. Move with WASD, the arrow keys or a left drag. Scroll to zoom, right-drag to rotate and tilt, or turn with Q/E. R returns to the overlook. The bottom-right arrows visit six authored viewpoints. Click a map pin to read the corresponding field note. H toggles the interface. Esc returns from a note, cinematic mode or the pause menu.

Visit **The hay meadow** from the viewpoint arrows, then select the farmhouse or its pin. **Enter farmhouse** takes you through the door. Inside, use WASD or the arrow keys to walk and drag to look. Walk back through the doorway or choose **Leave farmhouse** to return to the same strategy view.

Settings hold three graphics tiers, three lighting conditions, river ambience and an optional frame counter. The graphics, lighting and audio preferences persist in this browser.

## Verification

| Command | Purpose |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | Strict TypeScript, static checks and world invariants |
| `npm run test:browser` | Playwright launches local Chrome and starts Vite if needed |
| `npm run capture -- current medium` | Six fixed browser views, title, HUD and diagnostics |
| `npm run capture:river` | A browser recording of the moving cascade |
| `npm run capture:farmhouse` | Exterior, doorway, interior and return screenshots, with camera data |
| `npm run benchmark` | Three presets at overlook, falls and meadow |
| `npm run benchmark -- --stability` | 15 minutes of navigated rendering and settings changes |

Capture and benchmark scripts expect a running server. `VALLEY_URL` chooses dev or preview. `BROWSER_CHANNEL=msedge` selects Edge. In PowerShell, set environment variables with `$env:VALLEY_URL='http://127.0.0.1:4173'`.

See [progress](docs/PROGRESS.md), [test results](docs/TEST_REPORT.md), [performance](docs/PERFORMANCE.md), [visual review](docs/VISUAL_REVIEW.md), [asset sources](docs/ASSETS.md) and [roadmap](docs/ROADMAP.md).
