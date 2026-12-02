# Performance

These measurements cover the Chapter I release. See the [campaign performance results](CAMPAIGN.md#performance) for the expanded valley.

The test machine runs Windows 11 Pro, an AMD Ryzen 7 5700U, integrated Radeon graphics and 16 GB of RAM. Chrome 158 reported `ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C) Direct3D11 vs_5_0 ps_5_0, D3D11)`. The headless browser used the physical GPU with hardware acceleration. Results describe this driver and machine.

## Method

The production benchmark opens a fresh browser for each preset. It warms the scene, then records 12 seconds of animation frame intervals each at the overlook, cascade and meadow. It keeps real-time wind and water active. Reported submission time measures browser JavaScript and render submission on the CPU. Frame intervals include browser scheduling and GPU work. The CPU measurement does not isolate GPU time, and the test does not identify a single hardware bottleneck.

The longer run changes camera positions through the six views and switches between Low and Medium five times after the first sample. It uses actual rendering and logs 30 windows of at least 30 seconds. Gregg Tavares's WebGL-Memory tracker estimates live texture, buffer, renderbuffer and drawing-buffer allocations. The values exclude driver overhead. Geometry and texture counts come from Three.js. JavaScript heap is Chrome's approximate value. [WebGL-Memory methodology](https://github.com/greggman/webgl-memory)

The workload uses mostly shared textures and instancing. Terrain tiles are frustum culled. Plants use distance culling, near/far geometry and density by quality. Most shadows are reused until the camera crosses a coverage boundary or the player switches presets. Ultra uses a 512 × 384 reflection pass on every third render, with a single water plane for the local reach. A change to light loads one additional local HDR on demand, which is held for later reuse.

## Results

Each range covers the overlook, cascade and meadow. The results describe the final production build, with the longer stability run finished and other automated browser processes closed.

| Viewport | Preset | Render size | Mean FPS per view | p95 frame time | First ready frame |
|---|---|---|---:|---:|---:|
| 1366 × 768 | Low | 1120 × 629 | 60.0 | 16.8 ms | 5.64 s |
| 1366 × 768 | Medium | 1366 × 768 | 60.0 | 16.8 ms | 5.67 s |
| 1366 × 768 | Ultra | 1707 × 960 | 53.8–59.8 | 16.8–33.3 ms | 7.12 s |
| 1920 × 1080 | Low | 1574 × 885 | 60.0 | 16.8 ms | 5.82 s |
| 1920 × 1080 | Medium | 1920 × 1080 | 53.7–60.0 | 16.8–33.3 ms | 5.77 s |
| 1920 × 1080 | Ultra | 2400 × 1350 | 33.9–41.5 | 33.4–33.5 ms | 7.39 s |

Across all six runs, per-view p99 ranged from 16.9 to 33.9 ms. Low clears the representative integrated-GPU target of 30 FPS in both sizes and is the default. Measure Ultra's 60 FPS target on a capable dedicated GPU when one is available. The acceptance checks at 2560 × 1440 cover resizing and interaction. Sustained FPS was measured at the two sizes above.

All six benchmark runs logged zero browser errors. The capture JSON files beside the screenshots include cold shader compilation and automation pauses. The warmed runs, raw p99 data and exact renderer identification are in [evidence/performance](../evidence/performance).

At 1366 × 768, Low rendered 77–98 reported draw calls and 543–752 thousand triangles across the three views. Medium rendered 84–121 calls and 709–1,153 thousand triangles. Ultra rendered 92–145 calls and 969–1,675 thousand triangles. Three.js counted 32 textures in Low and Medium and 33 in Ultra. A reflection frame includes work beyond the final scene's reported call and triangle counts. The CPU submission sample ranged from 1.4 to 5.3 ms across these three presets.

## Stability

The longer run collected 30 windows totaling 15 minutes and 0.46 seconds. After the first five views, Three.js held 96 geometries and the instrument held 36 textures. Tracked texture memory alternated between 167.6 MiB on Low and 179.6 MiB on Medium. Total estimated GPU allocations held near 203.9 and 235.7 MiB, respectively. JavaScript heap stayed between 31.1 and 37.2 MiB after warm-up. The browser reported zero errors.

The stability session began on the production candidate before the last visual changes to the ridge surface and close-canopy fade. It ran alongside some capture and browser tests, which coincided with slower windows. The lowest window averaged 9.5 FPS and the last averaged 60.0 FPS. Use the independent production measurements for normal frame rate. [Stability chart](../evidence/performance/stability.png) · [Raw samples](../evidence/performance/stability.json)
