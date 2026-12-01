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

The river shares its centerline, channel width and elevation with the land. Shorter rows at the sill resolve a 2.8 m drop. Flow coordinates follow distance across and along the channel. The shader combines two scrolling slope fields, shallow transmission, Fresnel sky response, directional glints, cast shadows and a turbulence mask baked from emergent rocks. Medium adds short ripples. Ultra samples a 512 × 384 planar scene reflection every third render, projected from the local water level near the camera. The upstream and downstream reaches have different elevations, so a single reflection plane is an approximation around the cascade. The bed stays visible through the shallow surface.

The crest atlas is shared across presets. Instanced gravel density changes with quality, and the camera suppresses gravel above 65 m. The river renderer retains a single reflection target across preset switches. The owner calls its explicit disposal hook on teardown.

## Source study

The Three.js Water2 implementation derives its local normal from moving source fields, then samples reflection and refraction using a projective transform. The valley uses original moving fields in river coordinates and one reflection pass on Ultra. Lower presets evaluate a sky and bank approximation. [Three.js Water2](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/objects/Water2.js)

MengTo's creek optics source separates extinction with depth, angular Fresnel and rock-induced flow. The valley uses depth measured from the actual bed, a view-angle response and a downstream disturbance mask for each partly exposed boulder. [Creek optics source](https://github.com/MengTo/Skills/blob/main/agent-skills/3d/3d-ultra-realistic-water/assets/creek-optics.mjs)
