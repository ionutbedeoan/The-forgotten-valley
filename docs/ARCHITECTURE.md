# Architecture

React owns menus, preferences, field notes and accessible controls. A single WebGL2 renderer owns the camera, lighting, draw loop and resize lifecycle. React and the scene meet at preset changes, interaction state and projected landmark positions. Landmark pins update through DOM refs. The diagnostics overlay samples at a lower rate.

| Boundary | Contract |
|---|---|
| World coordinates | Right-handed metres. Y points up. Negative Z points upriver. The strategy camera target spans X −100 to +100 m and Z −165 to +75 m. |
| Land | The deterministic height service supplies bed, banks, paths, moisture and forest suitability. A render mesh samples this surface. Future walkability and buildability layers can query it without accessing the renderer. |
| Vegetation and river | Independent seeded generators use land queries and return scene groups with per-frame and quality hooks. World seed 1873 defines this chapter. |
| Camera and selection | One damped orbit target and a separate lens. Terrain clearance, zoom and target bounds apply to navigation. Landmark positions project to accessible buttons. |
| Survey map | The relief image uses the same height, shoreline and trail queries as the rendered terrain. Six keyboard-accessible stops select authored viewpoints. |
| Walking | `BuildingVisit` owns the eye-level camera, older tours and saved strategy pose. `navigation.ts` samples the terrain, collides at surveyed doorways, railings and stalls, and returns floor heights for interiors and the bridge. |
| Settlement | Local schedules compile collision-checked routes between work, rest and feeding sites. A shared clock drives actions and positions. The journal samples the same actor state used by the 3D models. |
| Atmosphere | Sun, hemisphere fill, HDR environment, tone mapping and distance fog share a lighting preset. Shadow coverage follows the camera target. |
| Assets | Runtime files under `public/assets/`. The loading manager reports failures. Terrain texture slots have local fallback pixels. The sky can fall back to the fog color. |
| Preferences | A versioned JSON object in localStorage. Validate each field and tolerate unavailable or invalid storage. |
| Browser evidence | `?review=1` exposes deterministic views, diagnostics and an explicit animation time. A normal session animates wind and water from elapsed frame time. |

World generation runs once per scene instance. Preset changes adjust existing instance counts, LOD, resolution and materials. The renderer reuses geometry and textures. World controls clear on blur and modal entry. Browser context loss pauses the scene and restoration resumes it. Local river sound starts after a user gesture.

Future simulation should address stable entities in world coordinates, keep time outside render state and read terrain through its public API. Add a save format when the world acquires mutable player state.
