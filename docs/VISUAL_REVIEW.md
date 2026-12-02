# Visual review

This review covers the original valley. See the [campaign browser visual review](CAMPAIGN.md#browser-visual-review) for the new farms, bridge, grotto and observatory.

The review uses real Chrome WebGL2 renders at 1366 × 768 and Medium quality, with world seed 1873. The capture script freezes wind and water for the six comparison views. The [river recording](../evidence/river-motion.webm) shows the moving scene. All nine supplied images informed the review. Their observations and sources are recorded in [reference research](REFERENCE_RESEARCH.md).

## Refinement rounds

| Pass | Browser observation against references | Change and resulting evidence |
|---|---|---|
| Baseline | Isolated grass crosses looked sparser than `game_14` and `game_29`. Uniform cyan ripples and a bright waterfall ramp overwhelmed the stones. The camera cropped the alpine skyline. | [Starting overview](../evidence/baseline/overview.jpg) · [Starting river](../evidence/baseline/river.jpg) |
| 1 · Ground cover and flow | Tall geometric grass linked the meadow patches. The river darkened and the cascade resolved into separate flow paths. Close blades still looked coarse against `game_14`. Crowns and ground still looked repetitive against `game_84` and `game_43`. | Reworked turf, gravel, bank and path blending. Added wind-bent grass, improved crown coverage and revised six camera poses. [Meadow](../evidence/round-1/farm.jpg) · [Falls](../evidence/round-1/river.jpg) |
| 2 · Trees and alpine surfaces | A new atlas initially obscured the overview and produced bright vertical sheets. After correction all six lanes were clear. The pool had clearer shallows and glints, and the marker's carving faced the route. Conifers still looked too cylindrical beside `game_84`. | Retained the [failed preview](../evidence/round-2/title.jpg). Corrected camera clearances and atlas coverage, then rebuilt grass scale, flowers, cliff layers and the foamy fall lip. [Corrected overview](../evidence/round-2-corrected/overview.jpg) · [Corrected river](../evidence/round-2-corrected/river.jpg) |
| 3 · Contact shadows and close assets | The scanned branches added the overlapping boughs seen in `game_84`. A contact mask grounded stones and trunks in the style of `game_43`. The waterfall split around visible rock ribs, and three HDR skies gave the light presets distinct color. The mountain photo recovered bedding, with a bright strip of foreground rock below it. | Added scan-derived close boughs and distance cutouts, separated waterfall sheets and replaced the mountain resampling with a distant relief mesh. [Forest](../evidence/final/forest.jpg) · [High pass](../evidence/final/mountain.jpg) · [Evening](../evidence/final/golden.jpg) |
| 4 · Distant terrain integration | The forward ridge looked too pale next to the deep tones in the reference clearings. Distorted snow bands drew the eye away from the meadow. | Reduced irregular depth offsets in the far ridge and graded the near alpine shoulder toward cooler vegetation. [Release high pass](../evidence/release/mountain.jpg) · [Release title](../evidence/release/title.jpg) |

Baseline and pass 1 include intentional camera changes. Later passes use the same six poses. The `round-3` folder records a dev-server capture with stale-dependency warnings. The `final` and `release` folders contain clean production browser captures. Frame counters in capture JSON include shader warm-up and screenshots. Sustained performance is reported separately.

[Side-by-side browser comparison of the falls, woods and high pass](../evidence/refinement-comparison.jpg)

## Release scorecard

Scores are a visual assessment on a 1–10 scale. The reference clips show a tighter management camera and finished settlements. This review compares natural materials, scale and atmosphere across similar viewing distances.

| Area | Score | Evidence and remaining gap |
|---|---:|---|
| Terrain | 7 | The worn path, exposed schist and gravel bars read at different distances. Steep riverbanks still show some stretched texturing. |
| Grass and understory | 7 | Seed heads, sedges and mixed blooms break the meadow into coherent patches. The reference has more continuous vegetation overhanging the water. |
| Trees | 7 | Close branches and layered silhouettes improved. Distance cutouts lose depth during orbit, and broadleaf shade gets heavy. |
| Water | 7 | The moving cascade, downstream eddies, shallows and wet stones read clearly. Local sparkle and foam still look more regular than in `game_14`. |
| Rocks and materials | 8 | Scans retain weathering and shape at close range. Granite steps and scattered gravel connect the sill to surrounding geology. |
| Lighting and shadows | 7 | Direction and color are distinct across the three presets. Fixed contact shading helps under the canopy. Some forest shadows could retain more detail. |
| Atmosphere | 8 | Layered peaks, sky and haze give the basin a clear alpine identity. The seam between scanned terrain and the distant relief can still be seen from some angles. |
| Composition | 8 | The river links the title view, falls and meadow. The western footpath leads to the waymark without crossing reserved farmland. |
| Visual consistency | 7 | Paths, rocks and flora share the same scale. The vista's photographic mountains retain more fine detail than the near terrain. |
| Camera usability | 8 | The six fixed views are clear, and mouse controls and terrain clearance work through the test routes. Very near leaves fade during free orbit. Dense stands can still obstruct views. |

[Overview](../evidence/release/overview.jpg) · [Falls](../evidence/release/river.jpg) · [Forest](../evidence/release/forest.jpg) · [Hay meadow](../evidence/release/farm.jpg) · [High pass](../evidence/release/mountain.jpg) · [Golden hour](../evidence/release/golden.jpg)

[Early morning](../evidence/release/morning.jpg) · [Settings](../evidence/release/settings.jpg) · [Free orbit before and after the close-canopy fade](../evidence/release/orbit-clearance.jpg)
