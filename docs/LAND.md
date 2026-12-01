# Terrain and mountain sources

The playable valley is an original authored heightfield with a winding river, an east-bank farm terrace, an old footway and a forested western ridge. The stream drops 2.8 m over a four-metre cascade. At the edge of the navigable area, the heightfield blends into topography around Kandersteg in the Swiss Bernese Alps. The game faces geographically east towards the Blüemlisalp massif when the camera faces world north. The distant topography is compressed 15:1 horizontally. Relative vertical scale ranges from 0.91 on closer walls to 1.14 at the far crest. The core uses metres directly.

## Distributed assets

| Files | Source and rights | Changes |
|---|---|---|
| `src/world/ridge-data.json`, `ridge-detail.webp` | [Copernicus DEM GLO-30](https://doi.org/10.5270/ESA-c5d3d65), [free and open licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf) | Extracted a 16.4 km square centred on 46.493° N, 7.6785° E from N46 E007. Resampled to a 225 × 225 metre-height grid and rotated the world axis. A separate 560² map stores sub-mesh gully normals and curvature. |
| `alpine-ridges.webp` | [SWISSIMAGE, Federal Office of Topography swisstopo](https://www.swisstopo.admin.ch/en/orthoimage-swissimage), [OGD terms](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices) | Mosaicked tiles from the federal SWISSIMAGE aerial orthomosaic at zoom 14. Reduced saturation and contrast, resampled to 2048 × 2048 and compressed locally. |
| `oeschinen-cliffs.webp`, `survey-profile.json` | [Oeschinensee panorama, Günter Seggebäing, Coesfeld](https://commons.wikimedia.org/wiki/File:20190725_Oeschinensee-Panorama,_Kandersteg_(06540-42_stitch).jpg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Cropped and regraded the mountain face, derived a skyline profile, and mapped the warped strip onto a distant, folded mesh. The adapted image and profile are distributed under CC BY-SA 3.0. |
| `sward-*.webp` | [Poly Haven, Leafy Grass](https://polyhaven.com/a/leafy_grass), [CC0](https://polyhaven.com/license) | Regraded scanned albedo and packed the two OpenGL normal components with roughness. |
| `litter-color.webp` and `moor-color.webp` | [Poly Haven, Forest Floor](https://polyhaven.com/a/forest_floor) and [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), [CC0](https://polyhaven.com/license) | Graded the orthographic grassland survey for macro surface breakup and the leaf-litter scan for forest understory. |
| `gravel-*.webp` | [Poly Haven, Gravel Ground 01](https://polyhaven.com/a/gravel_ground_01), [CC0](https://polyhaven.com/license) | Resampled the scan for the track and river gravel. Wet silt uses a shader colour and roughness blend. |
| `limestone-*.webp` | [Poly Haven, Rock Face 03](https://polyhaven.com/a/rock_face_03), [CC0](https://polyhaven.com/license) | Cooled the rock surface and remapped it over steep faces. |

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

Source: Federal Office of Topography swisstopo

The distribution includes [terrain credits](../public/terrain-credits.txt). All runtime assets are local. Developers can reproduce the material set and mountain inputs with `python scripts/prepare-land.py` and Pillow 13. The tool caches its source downloads in the system temporary directory.

## Implementation notes

Meng To’s landscape demo uses a warped multi-scale height function and colours surfaces by slope and moisture. The playable floor here is shaped around a particular river and two trails. A shared `heightAt` controls terrain, plants, rocks and camera clearance. `riverDistance`, `pathDistance` and `forestDensity` provide stable inputs for future placement checks. Geometry resolution decreases away from the playable floor and chunk culling reduces distant work. Material shading blends photoscanned albedo, roughness and normal detail according to the same river and trail distances, with rotated texture coordinates across two scales. [Landscape demo and source](https://github.com/MengTo/Skills/blob/main/agent-skills/web-design/threejs-landscape/demo/index.html)

The terrain bakes a 512 × 512 ambient-occlusion mask from actual tree and boulder footprints. One red channel carries accessibility, green isolates the immediate soil contact, and blue estimates canopy litter deposition. The terrain and meadow plants sample it in fixed world coordinates. Rotated sun shadows remain independent. Mountain faces blend the photographed colours with rock fractures projected sideways, which keeps steep walls from stretching the overhead image.
