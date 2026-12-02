# River, stone and trail assets

## Asset register

| Local asset | Origin and author | License and changes |
| --- | --- | --- |
| `src/world/river/stones.json`, `public/assets/river/boulders-*.webp` | [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01), Kless Gyzen | [CC0](https://polyhaven.com/license). Six scans reduced from 63,127 triangles in total to 300 each using meshoptimizer. Positions normalized, normals and original UVs retained. Color and normal atlases at 1024 px, roughness at 512 px, encoded as WebP. |
| `public/assets/river/bark.webp` | [Bark Brown 01](https://polyhaven.com/a/bark_brown_01), Rob Tuytel | CC0. Albedo reduced to 512 px for fallen spruce limbs. |
| `public/assets/river/chipped-granite.webp` | [Rock Boulder Cracked](https://polyhaven.com/a/rock_boulder_cracked), Dimitrios Savva and Dario Barresi | CC0. Albedo reduced to 512 px, reused as a small-scale height cue on the survey stone. |
| `public/assets/river/ripples.png` | Original periodic field synthesized for this project | Four channels store two slopes, crest height and fine turbulence. Built from seeded directional, band-limited noise. |
| Survey stone, broken tree limbs, gravel bars and water surface | Original project geometry and layout | Survey stone face bears an eight-point compass rose. The scanned stone variants, branches and streambed gravel follow terrain height. |

The full authored glTF headings were removed when the six meshes were packed. Positions are normalized independently per axis so placement can account for embedded rock depth. Gravel uses shared, low-detail geometry for its sub-decimeter stones.

## Rendering

The river shares its centerline, channel width and elevation with the land. Shorter rows at the sill resolve a 2.8 m drop. Flow coordinates follow distance across and along the channel. The shader combines two scrolling slope fields, shallow transmission, Fresnel sky response, directional glints, cast shadows and a turbulence mask baked from emergent rocks. Medium adds short ripples. Ultra samples a 512 × 384 planar scene reflection every third render, projected from the local water level near the camera. The upstream and downstream reaches have different elevations, so a single reflection plane is an approximation around the cascade. An asymmetric crest breaks around three partly exposed rock ribs. Seven translucent flow sheets follow individual ballistic arcs to the lower pool. Broken turbulence bands mark their landings, while embedded cobbles shelter gravel immediately downstream. The bed stays visible through shallow water.

The crest atlas is shared across presets. Instanced gravel density changes with quality, and the camera suppresses gravel above 65 m. The river renderer retains a single reflection target across preset switches. The owner calls its explicit disposal hook on teardown.

At Millrace Falls, the surface and translucent spill sheets share a 416 × 256 rock-height texture. The bake uses the rendered sill triangles and transformed boulder instances, then leaves a short sheltered strip below exposed rocks. The sheets follow the main spill height near the rocks and fan away closer to the pool. The 208 KiB texture is baked once and released with the river. [Before](../evidence/cascade-clearance/before/medium-falls-close.jpg) · [After](../evidence/cascade-clearance/final/medium-falls-close.jpg) · [Above the falls](../evidence/cascade-clearance/final/medium-falls-top.jpg)

The production screenshots cover the close angle on Low, Medium and Ultra, plus two oblique views of the same rocks. The three capture sessions logged no browser errors. The build, lint, 12 world tests, 12 Chrome scenarios and three focused Edge scenarios passed.

## Source study

The Three.js Water2 implementation derives its local normal from moving source fields, then samples reflection and refraction using a projective transform. The valley uses original moving fields in river coordinates and one reflection pass on Ultra. Lower presets combine a bank approximation with the current HDR sky, sampled at the perturbed reflection direction. [Three.js Water2](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/objects/Water2.js)

MengTo's creek optics source separates extinction with depth, angular Fresnel and rock-induced flow. The valley uses depth measured from the actual bed, a view-angle response and a downstream disturbance mask for each partly exposed boulder. [Creek optics source](https://github.com/MengTo/Skills/blob/main/agent-skills/3d/3d-ultra-realistic-water/assets/creek-optics.mjs)

## Runtime inventory and shoreline check

Chrome inspected a newly created river with the shipped seed 1873. Its six boulder batches contained 37, 52, 59, 45, 40 and 53 stones, for 286 scanned instances and 85,800 instanced triangles. Their shared source geometry contains 1,222 vertices and 1,800 triangles across all six variants. Position, normal, UV and index buffers total 49,904 bytes before GPU alignment. The river also allocated 1,154 gravel matrices. Low displays 507 stones from this gravel batch, Medium 877 and Ultra 1,154 below the gravel height cutoff. The river module contributes 15 mesh objects in total.

At 0.25 m intervals along both banks inside the playable 150 m river reach, the terrain-height query met the shared water elevation to floating-point precision. Separately, interpolation across 392 actual ribbon edges gave a maximum elevation difference of 0.036 m above the queried bank. The surface carries a deliberate 0.035 m raster depth bias. Alpha falls away over the shoreline. This measures attachment to the terrain; apparent shoreline width still changes with the camera angle and local slope.

The instantiated materials referenced six unique image textures. The survey marker and rock sill share one granite image and texture object. The following estimates assume decoded RGBA8 and complete mip chains for each source bitmap.

| Maps or attachment | Dimensions | Estimated GPU memory |
| --- | --- | ---: |
| Boulders, albedo and normal | Two 1024 Ă— 1024 | 10.67 MiB |
| Boulders, roughness | 512 Ă— 512 | 1.33 MiB |
| Bark and chipped granite | Two 512 Ă— 512 | 2.67 MiB |
| Ripple slopes, height and turbulence | 256 Ă— 256 | 0.33 MiB |
| **Source texture total** | **Six images** | **15.00 MiB** |
| Ultra reflection color, RGBA16F, single sample | 512 Ă— 384, single level | 1.50 MiB |
| Ultra reflection depth, 24 bits, possible 32-bit alignment | 512 Ă— 384 | 0.56â€“0.75 MiB |
| **Sources plus initialized Ultra target** | | **17.06â€“17.25 MiB** |

The six compressed image files occupy 657,505 bytes on disk. Working memory excludes host-side decoded copies, geometry, instance buffers, framebuffer padding and textures owned by the shared renderer. The HDR sky and shadow map are shared scene resources. The reflection target is retained after switching away from Ultra and released on teardown. Browser WebGL exposes object counts, while the actual driver's allocation size is implementation-dependent.
