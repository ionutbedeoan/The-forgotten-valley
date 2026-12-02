# Asset register

| Asset family | Origin and distribution |
|---|---|
| Terrain and mountain maps | Photogrammetric surfaces, Swiss aerial imagery and Copernicus elevations. Exact datasets, transformations, terms and notices in [LAND.md](LAND.md). The application links the distributed terrain notices from Settings. |
| Trees, bark, ground plants | Species, source files, derivative atlases, model reductions and license notices in [FLORA.md](FLORA.md). |
| Rocks, river optics and deadwood | Mesh scans, PBR maps, generated ripple field and carved waymark in [RIVER.md](RIVER.md). |
| Sky | *Kloofendal 48d Partly Cloudy (Pure Sky)* by Greg Zaal and Jarod Guest. Original local 1K HDR used for sky and environment lighting. [Asset](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) · [CC0](https://polyhaven.com/license) |
| Meadow boundary | Original curved pole and binding geometry. Uses the locally credited Bark Brown 01 texture. |
| Morning and evening skies | Separate 1K CC0 HDR panoramas. Greg Zaal photographed Qwantani Sunrise, Dimitrios Savva photographed Rosendal Park Sunset, and Jarod Guest processed both. Loaded locally on demand. [Qwantani Sunrise](https://polyhaven.com/a/qwantani_sunrise_puresky) · [Rosendal Park Sunset](https://polyhaven.com/a/rosendal_park_sunset_puresky) |
| Typography | Cormorant Garamond and Barlow, local Latin WOFF/WOFF2 from Fontsource. SIL Open Font License. Fontsource packages include the license documents. |
| Interface | Lucide icons under ISC. Original cartographic seal, favicon, field notes and layout. |
| Sound | Original filtered stereo noise loop synthesized in Web Audio after a user gesture. |

The nine user-supplied reference files serve private visual review and are excluded from Git and the build. No reference screenshot, video frame or ThreeUI scene is used as runtime artwork.

## Farmhouse

The farmhouse and its furnishings are original procedural meshes. Local PBR WebPs in `public/assets/farm` are 1K color and 512 px normal and roughness derivatives. The lime albedo was desaturated for the meadow's light. The design board under `design/farmhouse/` was generated from a previously rendered meadow view with ImageGen. The game uses its own 3D geometry.

| Runtime material | Scan source |
|---|---|
| Lime plaster | [Medieval Wall 01](https://polyhaven.com/a/medieval_wall_01), Rob Tuytel |
| Stone and fireplace | [Medieval Wall 02](https://polyhaven.com/a/medieval_wall_02), Rob Tuytel |
| Slate roof | [Grey Roof Tiles 02](https://polyhaven.com/a/grey_roof_tiles_02), Rob Tuytel |
| Timber and floor | [Wood Planks Grey](https://polyhaven.com/a/wood_planks_grey), Rob Tuytel |

All four scans use the Poly Haven CC0 asset license. Flagstones reuse the existing Rock Face 03 albedo credited in [LAND.md](LAND.md). [Poly Haven license](https://polyhaven.com/license)

## The First Settlers

| Runtime asset | Origin and processing |
|---|---|
| Barn, rails, workbench, stalls and animal troughs | Original metre-scale meshes. Oak, rubble and slate reuse the materials above. |
| Hay bundles and bedding | Straw detail from Dimitrios Savva and Rob Tuytel’s *Thatch Roof Angled*. The albedo was toned to suit the room, with 512 px normal and roughness derivatives. [Poly Haven asset and CC0 license](https://polyhaven.com/a/thatch_roof_angled) |
| Villagers | Grab3D’s *Medieval Villager* rigged model. The AI-assisted source is released as CC0. The installed GLB was reduced to 13,500 triangles and 1024 px WebP textures. Fabric colors, felt hats, held tools and job poses are project additions. [Source and license](https://grab3d.com/models/characters/medieval-villager/) |
| Sheep and pig | tevy v1 LOD1 CC0 GLBs with their original skinning and clips. The sheep has 6,000 triangles and the pig 5,500. [Sheep](https://tevy.dev/models/sheep) · [Pig](https://tevy.dev/models/pig) |
| Texture transcoder | The local Basis Universal JS and WASM are the copies shipped with Three.js r180. [Apache-2.0 license](../public/assets/settlers/BASIS-LICENSE.txt) |
