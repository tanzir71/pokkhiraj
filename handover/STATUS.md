# Pokkhiraj progress


## 1. Fly a team across Chengi Valley

Ported the static Three.js world and pixel kit. Fly, hover and land, pick up and deliver a team, and use the small map. Built and lifted off without console errors.

Changes and assumptions. Using the tanzir71 account named in the handover. Added optional tap-to-guide navigation. Terrain uses a 4 m mesh and a time-sliced queue. Landing in woodland uses a conservative biome check for now. Reference copies and planning notes stay local.

Next. Radio, dispatch, fuel, saves and tour screens.

## 2. Run radio calls and save tours

Ported dispatch, seeded days, radio, timed boarding and refuelling, score, marks, cards, local saves, history, export and import. Opened a tour and flew without console errors.

Changes and assumptions. Side tasks filtered until milestone 5. Kit cards only. Chengi Valley stays active until the next milestone. For now the fuel van meets you under your current position.

Next. Load planning, relief, promises, front changes and flight map.

## 3. Plan loads and move between fronts

Morning start selection, flight map, 18-front rotation, optional ferry flight, promises, weighted loading, evacuations and field fuel recovery. Built and boarded at Dighinala without console errors.

Changes and assumptions. Landing sites are numbered on the map. Choose parking on the morning board. A direct guided transfer may need manual steering around a border. A skip remains available.

Next. Hazards, hull, smoke and defensive door gun.

## 4. Add warnings, hull damage and defensive fire

Power lines, masts, kilns, low-altitude collisions, warning lines, smoke, nests, pinning, hull repair and spare aircraft. Resumed and departed on a call without console errors.

Changes and assumptions. Smoke only is in pause. Shooting checks nearby homes from the terrain generator. A 220 m clearing around posts keeps buildings away from nests. Tracers are visual only and nobody is targeted. Fixed wind for now.

Next. Side missions, sling, winch and traffic.

## 5. Fly supplies and rescue crews

Enabled the dispatch task queue, including the three big jobs. Added flares, boats, people, a winch timer, drops and swinging fuel drums. Built and lifted off with drums without console errors.

Changes and assumptions. The same action works from a low hover or a safe landing. Task clearings are open for access. Boats stay within locally clear water. People use simple movement.

Next. Seasons, night flight and the other helicopters.

## 6. Choose a season and fly all five helicopters

Added a seed and front picker, seasonal twists, aircraft cards, floats, rain, fog, wind, night lighting, geese and kites. Started a rainy monsoon day and boarded without console errors.

Changes and assumptions. Chil is the starter. The other birds appear as cards. Quiet radio rounds the two times rather than hiding them, as required by AGENTS.md.

Next. Audio, offline mode, phone controls, settings, sharing and credits.

## 7. Add Suno music, offline play, settings and sharing

Built an offline copy with an isolated worker cache, 4 music cues edited from two Suno takes, licensed ambient recordings, synthesized rotors and radio, settings, key binding, gamepad basics, phone layouts, PNG export, credits, site metadata and README. Boarded and lifted off without console errors.

Changes and assumptions. Original synthesized rotors and dust instead of separate licensed samples. Sharing uses the day’s map. The README capture waits for milestone 8 under the no-screenshot rule. No physical phones available in this workspace.

Next. Run dispatch, unit, browser and play checks. Capture the flight for README, fix issues and publish.

## 8. Verify flight, dispatch, offline play and touch controls

Added flight, hazard, rescue, storage, balance and browser tests. Verified 2,160 plans and 600 tours across 18 fronts. A relay pilot completed 25 days on endurance-214. A slower pilot kept three marks through day two on hijol-5141. All 30 timed guided approaches reached the ring within the 20% estimate tolerance and unloaded one team within six seconds of entering. Timed approaches used active posts and real terrain with wire and mast collisions disabled. The combined strategy lasted 5.63 days against 3.96 for nearest and 3.42 for urgency. Added a real flight capture, About me and local test instructions to the README.

Changes and assumptions. The guide routes around borders. Landing checks use actual prop placement. A reserve truck is queued only when the last usable litre leaves the pumps with no truck due. The radio keeps the two times visible and lists extra calls in the same board. Fixed overlapping touch menus, rooftop lifts and warnings. Desktop and phone-size Chrome flights ran for 60 seconds, then reloaded offline with the same position, score, calls and day. The light view recorded 60 fps, 86 peak draws and 147,840 peak triangles in Chrome emulation, with under 2.5 MB transferred before flight. Desktop Chrome, Edge, Firefox and Playwright WebKit were exercised on Windows. Frame rates varied by browser and load. Save-blocked play, aircraft, night, upgrades, transfers, PNG export and replay passed.

Next. Verify the public deployment. Physical iPhone and Android performance, native Safari, gamepad hardware, a Bangla reader’s review and human balance testing remain outside the automated checks. Search results alone did not establish name, map or setting clearance. The three optional hill fronts remain enabled as supplied.

