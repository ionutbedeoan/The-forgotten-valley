# Test report

This report records the Chapter I release. See the [campaign verification](CAMPAIGN.md#verification) for the expanded valley.

The desktop application was exercised through the Vite production preview on Windows 11 Pro. Chrome 158 and Microsoft Edge 158 both used WebGL2 through ANGLE on the integrated Radeon. The browser suite uses the real canvas and camera with keyboard, mouse, dialog and viewport events. It tests five routes on each browser.

Results on the final build were five passing Vitest checks, five passing Chrome checks and five passing Edge checks. Strict TypeScript, ESLint, production build and dependency audit also completed successfully.

| Route | Coverage |
|---|---|
| Enter, navigate, inspect and return | Title and field guide, WASD, panning, wheel zoom, right-drag rotation and tilt, reset, falls marker, hidden HUD, pause, resume, settings, audio preference and refresh persistence. |
| Second route | Camera target bounds, repeated Low/Medium/Ultra changes, golden hour, viewport resize through 1366 × 768, 1920 × 1080 and 2560 × 1440, simulated WebGL context loss and restoration, geometry count and working controls. |
| Failed terrain request | Intercepted a local texture request. Verified warning, fallback material and continued navigation. |
| Small screen | Verified desktop guidance, then returned to desktop from a size change while Settings was open. |
| Deterministic return | A fixed river view renders the same captured pixel rectangle after a detour to the alpine pass. Both camera directions use the same seed and animation time. |

Two interactive routes were driven through the production browser session. The first entered from the title, approached the falls, read the field note, changed morning light and ambience, returned to the title, and refreshed to confirm persistence. The second took a different route to the camera limits and ridge, repeated all graphics tiers, resized the canvas and recovered from a context interruption. The [screen captures](VISUAL_REVIEW.md) and [water recording](../evidence/river-motion.webm) supplement the assertions. The 1366 × 768 recording was decoded and checked for moving pixels.

Unit coverage verifies the deterministic land queries, submerged channel, shoreline match, meadow relief, cascade drop, settings defaults and contact mask. TypeScript, ESLint, Vitest, production build and dependency audit were executed. Vite reports a bundle-size advisory and ignores client-only directives in Lucide. The normal production captures and the motion recording logged zero browser errors. The test that intentionally blocks a texture exercises the accessibility status and runtime fallback.

The performance report contains the sustained session, frame-time results and an explanation of the instrument used to estimate graphics memory. Visual limitations are recorded in the scorecard. The browser test matrix covers the two installed Chromium browsers and this Radeon driver. [Performance](PERFORMANCE.md) · [Visual review](VISUAL_REVIEW.md)
