# Reference research

All nine files in the local reference directory were visually inspected before implementation. The original moving clip was unavailable. The filmstrip, individual frames and public demo still reveal the visual structure. Wind speed, water timing and construction timing cannot be inferred reliably from those stills.

| Image | Observed cue and application |
|---|---|
| IMG_2678.jpeg | The creator's post and embedded frame establish the original source and close elevated camera. The alpine project uses its own journal and settlement history. |
| contact_game.jpg | Sequence alternates dense wooded edges and open usable ground. Break up density around authored routes. |
| game_14.jpg | The stream is narrow enough for banks, plants and submerged stones to share the frame. Use selective glints and plants that interrupt the water edge. |
| game_29.jpg | Layers of tree crowns, fence, soil and rock read at medium distance. Keep scale references in the farm meadow. |
| game_43.jpg | Tree bases and boulders cast coherent directional shadows onto a walkable clearing. Embed stones and vary cover with the slope. |
| game_58.jpg | Warm directional light brings out grass tips and casts long shadows. Preserve shadow detail when changing exposure. |
| game_73.jpg | A bend defines the settlement footprint. Reserve the east-bank terrace and leave future crossing space. |
| game_84.jpg | Conifer crowns have gaps between overlapping boughs and visible taper. Evaluate the worst silhouette against daylight. |
| game_full.jpg | The same land remains identifiable across camera positions, weather and construction states. Keep the world seed and presets fixed during comparison. |

## Source implementations

The landscape demonstration's `landH` supplies both the terrain and scatter. Its grass vertex replacement computes wind phase from world position and a nonlinear bend from blade height. Its instancing and edge fade explain why a dense field can stay coherent during navigation. The valley adopts a shared height service and world-anchored wind. Cullable terrain chunks cover the playable area. [Runnable source](https://github.com/MengTo/Skills/blob/main/agent-skills/web-design/threejs-landscape/demo/index.html) · [Example prompts](https://github.com/MengTo/Skills/blob/main/agent-skills/web-design/threejs-landscape/demo/PROMPT.md)

ThreeUI's React wrapper maps named landscape states into launch parameters; the rendered scene resides in its self-contained example. This supports independently reproducible lighting and camera presets. The public Momiji Creek preview layers creek stones, overhanging trees and a distant opening. Its warm canopy and Japanese scene remain specific to that work. [Community implementation](https://github.com/MengTo/threeui/blob/main/src/shaders/landscape/LandscapeScene.tsx) · [Landscape scene](https://github.com/MengTo/threeui/blob/main/public/landscape.html) · [Gallery](https://threeui.com/) · [Momiji Creek](https://threeui.com/momiji-creek)

The creek optics module separates current deflection, transmission and Fresnel response. Distinguish the shallow margins, calm pool and turbulent sill. Adapt the physical principles to local terrain, normals and rock placement. [Creek implementation](https://github.com/MengTo/Skills/blob/main/agent-skills/3d/3d-ultra-realistic-water/assets/creek-optics.mjs)

The Towers implementation separates roof surface, soffit, ridges and fascia, with objects grouped for construction staging. This explains silhouette and assembly detail to preserve when authoring original alpine structures in a future chapter. The standalone repository lists no root license. No code, models or textures were copied from Towers. The Skills and ThreeUI Community repositories identify MIT licenses. Asset licenses are verified separately. [Towers source and gallery](https://github.com/MengTo/towers) · [Skills repository](https://github.com/MengTo/Skills) · [ThreeUI Community](https://github.com/MengTo/threeui)

## Skill inventory

The current upstream tree includes `threejs`, `threejs-landscape`, `threejs-weather`, `threejs-towers`, `3d-ultra-realistic-water`, `animate-3d-construction`, `site-3d-game-structures` and `design-glass-game-hud`. Installed the general Three.js and creek skills from the upstream tree alongside the existing landscape, level, asset, terrain, camera, HUD, optimization and browser-testing skills. Camera clearance, bounded controls, compact HUD, fixed review views and GPU measurements informed this build. Weather, structural kits and build animations are recorded for later chapters. [Game-development inventory](https://github.com/MengTo/Skills/blob/main/agent-skills/game-development/README.md)
