# Vegetation assets

The forest uses eight original tree meshes generated from metre-scale trunks, whorled conifer limbs and forked broadleaf branches. Fir and larch have different crown envelopes and branch spacing. Ash and aspen have different crown proportions and leaf arrangements. Coppiced shrubs reuse the ash leaf texture on a shorter, broader skeleton.

## Image provenance

| Local asset | Source and rights | Modification |
| --- | --- | --- |
| `fir.webp` | Daniel Greenheck, EZ-Tree pine leaf texture, MIT | Cropped individual sprigs, composited a complete bough from overlapping sprigs, varied exposure along the midrib and resized to 512 px. |
| `ash.webp` | Daniel Greenheck, EZ-Tree ash leaf texture, MIT | Cropped and composited an asymmetrical 512 px leafy branch. |
| `aspen.webp` | Daniel Greenheck, EZ-Tree aspen leaf texture, MIT | Converted autumn leaves to a summer palette, retained source luminance and assembled a new branch. |
| `bark.webp` | ambientCG Bark007, CC0 1.0, downloaded from the EZ-Tree demo texture mirror | Downsampled to 512 px and compressed to WebP. |
| `understory.webp` | Original project artwork | Seeded raster illustration of six cutouts. Meadow grass, tawny grass, sedge, fern, purple wildflowers and daisies use individually shaped blades, fronds and seed heads. |

The three MIT leaf derivatives ship with the original license in `public/assets/flora/EZ-Tree-LICENSE.txt`. Source revision `dcf309bd86bd521083d9c70f01f2de45fdc7c457`. [Source texture-specific license](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/LICENSE.md), [leaf source files](https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/app/public/textures/leaves), [Bark007](https://ambientcg.com/view?id=Bark007), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

The executable Meng To landscape example demonstrates root-anchored, spatially varying GPU grass wind. Valley vegetation adopts that principle with original GLSL, painted ecological tufts and terrain-dependent placement. [Landscape source repository](https://github.com/MengTo/Skills).

## Rendering

The near conifers retain their curved midribs and tapered secondary limbs. At distance, each bough becomes two textured triangles and each bole retains its main silhouette. Tree distributions use the same seed across quality levels. A small hysteresis band stabilizes detail changes during camera movement. Ground plants use one atlas with per-instance tile offsets, shader wind and a distance fade. Sixteen spatial tiles permit frustum and distance culling across the meadow and river corridor.
