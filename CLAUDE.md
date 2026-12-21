# Cursus Honorum

Een roguelite deckbuilder over de val van de Romeinse Republiek (ca. 75–49 v.Chr.), in de geest van Slay the Spire met de politiek en dynastie van Imperator en Crusader Kings. Je speelt één Romeins leven (en dat van je erfgenamen) op weg naar het consulaat.

## Afspraken met Tom (de ontwerper)

- **Taal:** alle tekst in het spel en alle antwoorden aan Tom in het Nederlands. Commentaar in de code ook in het Nederlands.
- **Stijl:** zachte pastelkleuren, rustige typografie (Cinzel/Georgia voor titels). **Geen katten of kat-mascottes** in dit project, ook al staat dat in een algemene huisstijl.
- **Kaarten zijn de kern.** Nieuwe features dienen het spel met de stapel: personages, ambten, huwelijk en bezit leveren kaarten of beïnvloeden ze. Strategie op de kaart blijft licht.
- **Confrontaties moeten als politiek voelen**, niet als vechten: een stemming in de Senaat, een proces op het Forum, een verkiezing. Geen "vijand met levenspunten".
- **Geschiedenis loopt vrij**, maar met de bekende personages (Cato, Pompeius, Crassus, Cicero, Caesar, Clodius, Catilina) en hun karakter.
- **Geen legers bouwen.** Op de kaart doet de speler wat een Romeinse edelman deed: reizen, landgoederen, patronaat, bouwwerken, studeren, trouwen.
- **Graphics zijn belangrijk.** Alles in 3D draait op three.js `WebGPURenderer` (met WebGL2 als terugval via `?webgl`); de kaart is in Imperator-stijl.
- Een artifact noem je tegenover Tom "bijgewerkt" of "gemaakt", nooit "gepubliceerd".

## Opbouw

- `src/zitting/` – **De Zitting**: de confrontatie-engine. `logic.ts` (pure reducer: kaarten, senatorgroepen, schandaal), `proloog.ts` (personage, opleiding, vaardigheden), `Zitting.tsx` (UI), `curiaScene.ts` + `Curia3D.tsx` (3D Curia en Forum).
- `src/campaign/` – **Eén leven**: de campagne.
  - `world.ts`: wereldtoestand en regels (pure reducer `wreduce`), provincies, landschap (`PROV_INFO`), acties, gebeurtenissen, rivalen-AI, einde.
  - `family.ts`: familie, kinderen, opvoeding, huwelijk, adoptie, opvolging.
  - `deck.ts`: je eigen stapel: beginstapel uit vaardigheden, beloningen (1 van 3 kiezen na een overwinning), erfenis bij opvolging. Vrienden, huwelijk en ambt voegen er situatiekaarten aan toe (`situationCards` in `world.ts`). Verbeterde kaarten hebben een `+` achter hun id (`upgradeCard` in `logic.ts`).
  - Bouwplannen en relics: kaarten hebben een `plan` (schandaal, traditie, redenaar, patronaat) en sleutelwoorden (eenmalig, behoud). Na een overwinning kies je een bouwplan (`rewardOffers` in `deck.ts`). Relics (`src/zitting/relics.ts`) komen uit ambt, vrienden, bouwwerken (`BUILDING_GRANTS` in `world.ts`) en beloningen; `relicsOf(w)` geeft ze aan de Zitting (`Setup.relics`).
  - Veldslagen zijn een krijgsraad: een kleine Zitting (2 beurten, 3 groepen: legaten, veteranen, hulptroepen) via `buildEncounter` (`kind: "battle"`); de uitslag gaat via `BATTLE { r }` naar `resolveBattle` in `world.ts`.
  - Leerweg (RPG-opbouw): `w.leerweg` 0 = alleen "Loop mee met je leraar" (de leraar speelt een demozitting via `coachMove` in `logic.ts`, `role: "demo"`), 1 = je eerste zaak, 2 = vrij. `unlockLevel(w)` in `world.ts` laat acties stap voor stap vrijkomen; oude spellen zonder `leerweg` hebben alles open.
  - Begeleide proloog: `w.chapter` 1 tot 6 (nobody in Arretium, Asculum of Capua, `HOMES`/`chapterActions`/`chapterAfter` in `world.ts`), 7 = vrij spel. Per hoofdstuk één of twee acties zonder actiekosten, geen einde-jaar-knop, geen gebeurtenissen; zaken in hoofdstuk 3 tot 6 zijn `role: "tutorial"` met `claim: "c3"|"c5"|"c6"` (zie `buildBase` in `encounters.ts`); verlies = zwakkere tegenstander bij de volgende poging (`tries`). Sim: `NOLEER=1` slaat de proloog over.
  - `politics.ts`: diepgang. Facties (optimaten, populares, ridders) met een eigen agenda: elk jaar een stemming, ze onthouden hoe je stemde (`pol.votes`) en kleuren de zalen (`partyLean`). Keerpunten uit de geschiedenis (Spartacus, Catilina, de samenzweerders, de wraak van Clodius, Caesar of Pompeius) met eigen kaarten. Deugden dignitas, pietas en gloria (kaart bij 5, bondgenoten, beloningen). Beloften die worden opgeëist en vetes; bij opvolging erft de zoon vijanden, beloften en wrok van facties (`inheritPolitics`). Staat in `w.pol`.
  - `encounters.ts`: zet campagnesituaties om in Zitting-scenario's.
  - `worldmap.ts`: de 3D-kaart (terrein uit `public/terrain.json`, geschilderde textuur, provincies, rivieren, bomen, steden, schepen, labels).
  - `portrait.tsx`: getekende SVG-portretten (vaste gezichten voor bekende personages, gegenereerd voor familie).
  - `Campaign.tsx`: de interface (HUD, panelen, stamboom, vensters, het Forum-scherm).
  - `forumWalk.ts`: het Forum Romanum als plek in de campagne: je loopt als je eigen personage rond, gebouwen zijn deuren, personages en familie lopen er als poppetjes.
  - `forumDoors.ts`: welk gebouw welke actie opent (Curia = wet, Rostra = verkiezing, basilica = proces, tempel = bouwwerk) en waar de bekende Romeinen rondhangen.
- `forum/` – de losse 3D-wandeling door het Forum Romanum (14 n.Chr.), van de threads "Bouw 3D-wandeling" en "Maak Forum fotorealistisch". De game gebruikt `forum/src/render`, `forum/src/world`, `forum/src/shared` en `forum/src/game` via `src/forumBridge.ts` (typen voor die JS-modules). Ook processen en verkiezingen in De Zitting (`venue: "forum"`) spelen op dit Forum.
- `sim/` – bots die honderden spellen spelen voor de balans (`campaign-sim.ts`, `zitting-sim.ts`).
- `tools/gen-terrain.mjs` – maakt `public/terrain.json`.
- `src/RomeDeckbuilder.tsx`, `game.ts`, `map3d.ts`, `main.tsx` – het oudere eerste prototype (build via `build.mjs`).

Spelregels horen in de pure reducers (`world.ts`, `family.ts`, `logic.ts`), niet in de React-componenten, zodat de sims ze kunnen draaien.

## Bouwen en testen

```bash
npm install
node build-campaign.mjs     # -> dist-campaign/ (index.html + terrain.json)
node build-zitting.mjs      # -> dist-zitting/
npx tsc --noEmit -p .       # typecheck
npx esbuild sim/campaign-sim.ts --bundle --platform=node --outfile=/tmp/cs.cjs && node /tmp/cs.cjs   # balans
```

- Inzoomen op Rome op de kaart (of de knop "Naar het Forum") opent het Forum. Het Forum staat nog in 14 n.Chr.; aanpassen aan 75–49 v.Chr. is een latere stap.
- React en three.js worden niet gebundeld: React als UMD-globals, three via een importmap van jsdelivr. Om lokaal te testen zonder internet, stuur die verzoeken in Playwright door naar `node_modules`.
- Bekijk de build met `python3 -m http.server 8767 --directory dist-campaign` en open `index.html?webgl` in headless browsers (die hebben geen WebGPU en zijn traag: de kaart kost daar tot ~40 s).
- Test altijd zowel desktop (1440×900) als telefoon (390×844): geen fouten in de console en geen horizontale overloop.
- Na een sim-wijziging letten op: winstpercentage, hoe vaak de speler consul wordt, aantal kinderen/opvolgingen, en geen vastgelopen spellen.

## Artifacts

- Eén leven: https://claude.ai/artifact/4p2sRiSVFs6dLwk7XfE3cM (bestanden `index.html` en `terrain.json` uit `dist-campaign/`)
- De Zitting: https://claude.ai/artifact/PxQ57NiGPS7LaQUgUwrrqK (uit `dist-zitting/`)
