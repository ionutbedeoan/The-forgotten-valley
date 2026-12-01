# Vegetation assets

The forest combines original branch meshes with textured needle sprays and cutouts baked from high-resolution scanned trees. The conifer stands vary crown height, width and branch spacing. Broadleaf groves and coppiced shrubs use shorter, wider silhouettes.

## Image provenance

| Local asset | Source and rights | Modification |
| --- | --- | --- |
| `fir.webp` | Daniel Greenheck, EZ-Tree pine leaf texture, MIT | Cropped individual sprigs, composited a complete bough from overlapping sprigs, varied exposure along the midrib and resized to 512 px. |
| `ash.webp` | Daniel Greenheck, EZ-Tree ash leaf texture, MIT | Cropped and composited an asymmetrical 512 px leafy branch. |
| `aspen.webp` | Daniel Greenheck, EZ-Tree aspen leaf texture, MIT | Converted autumn leaves to a summer palette, retained source luminance and assembled a new branch. |
| `bark.webp` | ambientCG Bark007, CC0 1.0, downloaded from the EZ-Tree demo texture mirror | Downsampled to 512 px and compressed to WebP. |
| `understory.webp` | Original project artwork | Seeded raster illustration of six cutouts. Meadow grass, tawny grass, sedge, fern, purple wildflowers and daisies use individually shaped blades, fronds and seed heads. |
| `fir-volume.webp`, `larch-volume.webp`, `spruce-0.json` | [Fir Tree 01](https://polyhaven.com/a/fir_tree_01), Rob Tuytel and Rico Cilliers, [CC0](https://polyhaven.com/license) | Baked full-crown views and slices from dense and sparse variants. Extracted branch poses for the close-range needle mesh. The sparse variant stands in for larch. |
| `young-fir.webp`, `spruce-1.json` | [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium), Rob Tuytel and Rico Cilliers, [CC0](https://polyhaven.com/license) | Baked crown views and extracted a second set of branch poses for younger trees. |
| `wild-broadleaf.webp` | [Tree Small 02](https://polyhaven.com/a/tree_small_02), Rico Cilliers, [CC0](https://polyhaven.com/license) | Baked silhouette and crown slices. Regraded the atlas for late summer. |

The three MIT leaf derivatives ship with the original license in `public/assets/flora/EZ-Tree-LICENSE.txt`. Source revision `dcf309bd86bd521083d9c70f01f2de45fdc7c457`. [Source texture-specific license](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/LICENSE.md), [leaf source files](https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves), [Bark007](https://ambientcg.com/view?id=Bark007), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

The executable Meng To landscape example demonstrates root-anchored, spatially varying GPU grass wind. Valley vegetation adopts that principle with original GLSL, painted ecological tufts and terrain-dependent placement. [Landscape source repository](https://github.com/MengTo/Skills).

## Rendering

The close conifers use instanced stems and needle sprays. Distant crowns use camera-facing full-tree cutouts. Tree distributions use the same seed across quality levels. A small hysteresis band stabilizes detail changes during camera movement. The grass uses GPU-bent geometric blades, with separate fern and sedge cutouts and geometric flower clusters. Spatial tiles permit frustum and distance culling across the meadow and river corridor. Ground plants sample the shared contact mask once at their roots.

Visible leaves and needles fade as the lens passes within a few metres. The shadow-casting geometry and tree trunks remain in place. This keeps small foreground branches from covering the whole frame during orbit.
