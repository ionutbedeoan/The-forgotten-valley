# Farmhouse verification

The approved slice adds one alpine farmhouse to the east terrace of the existing meadow. A real west-facing doorway at local +Z connects the stone path to the single room. Indoor movement uses an eye-level camera, wall and furniture collision, and an exit trigger only within the passage. The strategy snapshot is restored on exit. Reduced motion uses the same destination and collision rules.

## Browser visual review

The exterior and interior were compared with the approved [design board](../design/farmhouse/concept.png) and the original valley images. The first browser pass showed a pale, nearly continuous roof, a bright ceiling hotspot and grass at the wall edges. The second pass added individual irregular slate courses, adjusted the camera to frame the house with the falls and corrected the floor perimeter. The final pass refined the path stones, furnishings and lighting. Room fill is applied to house materials, alongside the outdoor sun, environment and shadow map.

The gabled silhouette, scale, open threshold and layered surfaces follow the concept. The interior has fewer small props and less directional daylight detail than the design image. Its hearth is unlit. [Exterior](../evidence/farmhouse/release/exterior.jpg) · [Threshold](../evidence/farmhouse/release/threshold.jpg) · [Interior](../evidence/farmhouse/release/interior.jpg) · [Returned view](../evidence/farmhouse/release/return.jpg)

[Browser comparison](../evidence/farmhouse/comparison.jpg) · [Table and survey map](../evidence/farmhouse/release/furnishings.jpg) · [Evening preset](../evidence/farmhouse/release/evening-interior.jpg) · [Continuous visit recording](../evidence/farmhouse/visit.webm)

## Test routes

- Select the rendered roof, enter, verify the camera crosses the threshold, walk and turn inside, change graphics settings and light, resize to 1920 × 1080, pause with Esc, leave by button and compare the saved strategy pose.
- Enter by keyboard in reduced-motion mode, walk into a wall and table, return through the actual door, and verify that the strategy controls reappear.
- Block one farmhouse texture request and verify fallback materials, status feedback and a working route.
- Re-run the existing valley routes for camera, settings, context restoration, missing terrain assets, small screens and deterministic captures.

Automated geometry checks cover the sampled foundation height, approach path, doorway, interior walls and furniture. [Site survey](FARMHOUSE_HANDOFF.md) · [Asset sources](ASSETS.md)

The final production build, strict TypeScript, ESLint, all seven Vitest checks and all eight Playwright scenarios in each of Chrome and Edge passed. The ordinary route capture logged no browser errors. The test that blocked a texture observed the expected fallback and kept the visit playable. Vite emitted its existing bundle-size advisory.

## Performance and recording

On the Ryzen 7 5700U with integrated Radeon, Chrome 158 used hardware WebGL2 through ANGLE and D3D11. In four warmed eight-second samples at a 1366 × 768 viewport, Low and Medium both averaged 60.0 FPS at the meadow and in the room. Frame-time p95 was 16.9–17.0 ms and p99 was 17.1–17.3 ms. The two preset launches reached the first ready frame in 5.32–5.83 s. The separate recording session showed more variation, so the warmed benchmark is reported with its sampling duration. [Benchmark samples](../evidence/farmhouse/benchmark.json) · [Recording diagnostics](../evidence/farmhouse/performance.json)

The continuous 1366 × 768 WebM was decoded in Chrome and checked for changing frames. Neither benchmark reported browser errors.
