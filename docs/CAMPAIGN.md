# The Valley Reborn

The seven roadmap chapters form one peaceful desktop campaign. The eighth development step covers the enlarged region, Romanian language and end-to-end verification. The game presents eight objectives in the campaign journal, with separate map destinations and on-foot interactions.

| Objective | How the systems meet |
| --- | --- |
| Read the inheritance letter | The house interior introduces the reserve, the lower road and the retired surveyor’s trail. |
| Meet a resident | A nearby resident speaks through the same exploration controls used for buildings and activities. |
| Fill the winter reserve | Grain becomes flour at the watermill. A surveyed and constructed granary stores six units. |
| Bring Larchfold back to life | Timber and limestone restore a cottage, unlock two beds and welcome Mara. A courier harvests, crosses the mill bridge, mills the batch and carries flour back to the granary. |
| Trade at Stonebridge Market | Klara exchanges grain, flour and cloth for coins. The market supplies wood, limestone and the lens. |
| Recover the survey records | The chart at the tarn and the note in the limestone grotto record the pieces of the three-ring puzzle. The restored drawer reveals the observatory plans. |
| Restore the observatory | A cut lens, timber and limestone repair the building and open its instrument room. |
| Reopen the valley trade road | The third farm opens two more growing beds and welcomes Petru. Its first harvest and a completed supply contract close the campaign. |

During and after the story you can care for the sheep, gather wool, weave cloth in Larchfold and sell it at the market. A woodlot and a limestone scree replenish supplies. The calendar cycles through four seasons and day and night. Wheat matures faster in summer and slower in winter. Weather changes the light, visibility, foliage and ground. Resting in the farmhouse advances unfinished work to the next morning.

The map uses the shared terrain heights and road data. The original 200 × 240 m area grew to 386 × 375 m, or about 3.02 times its area. The southern road passes the two added farms, the market, the walkable three-arch bridge and the trail to the grotto. The high observatory remains above Glasswater Tarn.

Progress saves in the browser. The legacy two-bed save migrates to the six-bed format. The save records construction, courier cargo, the calendar, the journal and the last usable camera or walking position. Existing asset licenses still apply. The new structures, atmospheric effects and score were authored in the project using its existing Three.js asset pipeline. The shipped game loads all media locally.

## Browser visual review

The original nine reference images guided the successive browser reviews of canopy density, rock and water contact, terrain transitions, shadow depth and the legibility of building entrances. Each revision was rendered at the same viewpoints to check those details. For the new areas, the autumn farm and winter meadow show the range of vegetation and roof treatments, while the lit grotto and observatory show how the paths and interiors read under different light. The south bridge has three open stone arches over the visible river. The review from inside the observatory caught missing back faces on the dome lining. The final room capture shows the timber lining, the telescope's saddle and the narrow sky opening along the instrument.

- [Larchfold in autumn](../evidence/campaign/final/larch-autumn.jpg), [its loom room](../evidence/campaign/final/larch-interior.jpg) and [High Meadow in winter](../evidence/campaign/final/high-meadow-winter.jpg)
- [Stonebridge](../evidence/campaign/final/stone-bridge.jpg) and [grotto interior](../evidence/campaign/final/grotto-interior.jpg)
- [The restored observatory](../evidence/campaign/final/observatory-evening.jpg), [its instrument room](../evidence/campaign/final/observatory-interior.jpg) and [the valley at night](../evidence/campaign/final/valley-night.jpg)
- [Romanian relief map](../evidence/campaign/final/map-ro.jpg), [campaign journal](../evidence/campaign/final/campaign-ro.jpg) and [farm ledger at 1024 × 640](../evidence/campaign/final/ledger-ro.jpg)

Run `npm run capture:campaign` against a running server to reproduce the Medium preset views at 1366 × 768. The capture places a completed campaign through the normal save loader so it can also show the buildings before and after restoration. [Capture measurements](../evidence/campaign/final/capture.json)

## Verification

The TypeScript check, ESLint, production build and 21 unit checks passed. Unit checks verify a continuous walking route from the original yard through the southern farms and market, across the stone bridge and from the northern rest to the observatory. They also cover the two-bed save migration, season clock, resource costs and a courier delivery across multiple reloads.

The final production preview passed 22 browser scenarios in Chrome and 22 in Edge on Windows. The scenarios cover the full campaign, the Romanian ledger at 1024 × 640, the new bridge, wool processing and sale, walking-position recovery and the original valley, house, barn and watermill routes. Graphics context recovery, texture fallback and the unsupported-size notice were also checked.

A separate Chrome run played all eight objectives in 10 minutes and 29 seconds with the ordinary farm clock. It waited for crops, the courier’s full delivery, milling and each restoration, then reloaded the completed game and verified the Romanian ledger at 1024 × 640. The test pins the settlement schedule for the miller encounter and reads positions through the review diagnostics. Run it with `VALLEY_REAL_CLOCK=1 npm run test:browser -- tests/campaign.spec.ts -g 'completes the eight objectives'`. In PowerShell, set `$env:VALLEY_REAL_CLOCK='1'` before running the npm command.

## Performance

Chrome used WebGL2 and the integrated AMD Radeon through ANGLE D3D11. The seven 1080p viewpoints each ran for 12 seconds with the live calendar. The numbers cover that machine and driver. All three presets logged zero browser errors and zero sampled frames longer than 100 ms.

| Preset | Render size | Mean FPS per viewpoint | p95 frame time | First ready frame |
| --- | --- | ---: | ---: | ---: |
| Low | 1574 × 885 | 60.0 | 17.0 ms | 10.06 s |
| Medium | 1920 × 1080 | 48.1–60.0 | 16.8–33.6 ms | 9.93 s |
| Ultra | 2400 × 1350 | 30.0–48.3 | 33.5–50.1 ms | 15.53 s |

Medium at 1366 × 768 averaged 60.0 FPS with p95 near 17 ms in the autumn farm, winter meadow, grotto interior and restored observatory. Low is the default quality. [Full viewpoint samples](../evidence/campaign/performance) · [Restored scene samples](../evidence/campaign/final/capture.json)

The first sustained pass exposed a pause as the market lantern switched on at dusk near the grotto. The Three.js program key includes the number of point lights, so changing visibility caused a fresh set of shader programs. The region now shares two point lights and changes their positions and intensities. Repeating the same warmed camera and calendar transition reduced its longest frame from 4,850 to 16.8 ms. The revised grotto and observatory captures retain the warm light on the stone and trim. [Dusk comparison](../evidence/campaign/performance/lantern-dusk.json)

The stability run cycled the seven viewpoints at 1366 × 768 from a fresh save with the live calendar, weather, Low and Medium quality changes. It completed 30 windows spanning 900.30 seconds. Each window averaged 60.0 FPS after rounding to one decimal place. The highest p95 was 17.0 ms and the longest sampled frame was 33.8 ms. The browser reported zero errors. After warm-up, estimated WebGL memory remained within 413.6–413.9 MiB on Low and 445.7–445.8 MiB on Medium. The restored dome lining and telescope saddle were subsequently checked in the room capture. [Sustained samples](../evidence/campaign/performance/stability.json)
