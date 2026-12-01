# The Forgotten Farm

## Lucrul aprobat

Adăugăm o singură casă de fermă alpină în pajiștea existentă. Jucătorul o găsește din vederea strategică, trece pragul, explorează camera principală și revine la vederea din care a pornit. În această etapă, casa servește drept reper al familiei și probă de scară pentru viitoarele clădiri.

## Amplasament și scară

Casa are amprenta de 8,6 × 6,8 m și centrul la `X=34, Z=12`. Ușa se deschide spre vest, în dreptul golului dintre segmentele de gard. Latura de 8,6 m urmează axa Z. Toate punctele clădirii folosesc același sistem local de coordonate.

Am măsurat terenul cu `heightAt`. Zona amprentei variază între 2,32 și 2,45 m altitudine în coordonatele jocului. Un soclu din piatră acoperă această variație. Pardoseala propusă este la 2,51 m, iar la prag terenul este la 2,36 m. O lespede largă acoperă diferența într-o singură treaptă de aproximativ 15 cm. Colțul cel mai apropiat rămâne la circa 30 m dincolo de marginea râului. Racordul de lângă `X=22, Z=12` unește pragul cu poteca existentă printr-o alee de aproximativ 9 m.

## Concept vizual

Exteriorul are un soclu din calcar, tencuială de var, grinzi de larice și un acoperiș în două ape din lespezi de ardezie. Panta de aproximativ 46° și coșul asimetric dau casei o siluetă ușor de recunoscut din pajiște. O ușă lată de 1,25 m, obloane simple și o treaptă joasă marchează intrarea. Aleea întrerupe iarba numai cât să se citească traseul. Din vederea strategică, casa păstrează cascada vizibilă.

Interiorul are o singură cameră, cu vatră de piatră spre capătul din spate, grinzi vizibile, dușumea, bancă, masă și o hartă împăturită. Lumina zilei intră pe ușă și pe ferestre. Un culoar liber de 1,4 m leagă pragul de centrul camerei. Harta servește drept indiciu narativ și păstrează continuitatea cu jurnalul bunicului.

Planul fixează dimensiunile și traseul. Conceptul generat cu ImageGen pe baza capturii reale a pajiștii ilustrează materialele, proporțiile și lumina. Vatra poate rămâne stinsă, potrivită unei case părăsite. Scena din browser va folosi geometrie și materiale 3D.

[Plan de amplasare și traseu](../design/farmhouse/site-plan.png) · [Concept exterior și interior](../design/farmhouse/concept.png)

Pentru materialele noi, sursele verificate sunt scanuri CC0. Tencuiala și ardezia vor avea normal și roughness la scară reală. Testăm mai întâi reutilizarea lemnului și a pietrei existente. [Medieval Wall 01](https://polyhaven.com/a/medieval_wall_01) · [Grey Roof Tiles 02](https://polyhaven.com/a/grey_roof_tiles_02) · [Licență](https://polyhaven.com/license)

## Traseu și interfață

1. În vederea strategică, jucătorul folosește camera existentă sau punctul de vedere al pajiștii. Selectează casa prin clic ori prin reperul focalizabil cu Tab.
2. Nota de teren arată acțiunea **Enter farmhouse**. Declanșarea ei salvează poziția și rotația camerei strategice. Camera se apropie dinspre alee, trece prin deschiderea reală a ușii și se oprește în interior. Cu preferința de mișcare redusă, trecerea se face direct la același punct sigur.
3. În cameră, WASD și săgețile permit deplasarea, iar tragerea cu mouse-ul permite privirea. Coliziunile folosesc contururi simple pentru pereți, prag, vatră și mobilier. Intrarea și ieșirea au controale accesibile prin tastatură. Interfața păstrează stilul notelor și comenzilor existente.
4. Jucătorul iese prin ușă sau folosește **Leave farmhouse**. Jocul revine la camera strategică salvată. Esc deschide pauza și restabilește focalizarea la revenire. O redimensionare în limitele desktop păstrează poziția și controlul.

Stările urmărite sunt vederea strategică, apropierea, interiorul și revenirea. În apropiere, acțiunea de intrare este temporar indisponibilă pentru a evita declanșări repetate. Dacă încărcarea materialelor eșuează, clădirea folosește materialele de rezervă și păstrează traseul navigabil. Telefoanele afișează mesajul desktop existent.

## Implementare aprobată

- **Construcție.** Reutilizăm Three.js, texturile licențiate potrivite și interfața de repere. Construim într-un singur grup 3D soclul, pereții cu goluri, tâmplăria, acoperișul și camera. Marcăm intrarea cu aceeași geometrie locală folosită de coliziuni. Verificăm clădirea la scară și ajustăm iarba de sub amprentă.
- **Interacțiune locală.** Folosim un adaptor tipizat pentru reper și intrare. Camera și coliziunile rămân în motor. React afișează acțiunile și starea, fără actualizări la fiecare cadru. Interacțiunea folosește aceeași scenă pentru exterior și interior.
- **Verificare.** Testăm intrarea atât prin maus cât și prin tastatură, ieșirea pe ușă și din interfață, revenirea exactă la cameră, coliziunile, redimensionarea, pauza, mișcarea redusă și comutarea presetului din interior. Rulăm typecheck, lint, testele unitare, testele Chrome și Edge și buildul. Capturăm exteriorul, pragul, camera și traseul continuu din browser.

Versiunea aceasta acoperă casa, camera ei principală și accesul. Grajdul, moara, podul și atelierul rămân pentru restul Fazei 2. Controlul unui personaj în toată valea aparține Fazei 3. [Roadmap](ROADMAP.md)

Rezultatele traseului și capturile din browser sunt în [Farmhouse QA](FARMHOUSE_QA.md).
