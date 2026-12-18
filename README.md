# Arrakis Command • Windward Gate

A browser survival game for Track 2, **Arrakis Pulse – The Spice & Sand Protocol**. Deliver 200 spice before the storm, conserve water, evade sandworms and identify a forged transaction.

![Windward Gate and the desert approach](public/assets/basin/gate.webp)

## Run locally

Use Node.js 22.12 or newer with npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the local URL that Vite prints. The game needs no API keys or backend.

| Command | Result |
| --- | --- |
| `npm test` | Run the simulation, campaign and ledger tests. |
| `npm run build` | Check TypeScript and create the production site in `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run offline` | Build the site and generate `Arrakis-Command.html` in the project root. |

To play offline, open the generated HTML file in a desktop browser. Campaign progress stays in browser storage and may vary with the file path and browser.

## Choose a mode

Choose **Enter Windward Gate** for the real-time 3D expedition. Use **Strategy campaign** for the existing five-district game and its saved progress. The expedition is a self-contained single mission. It does not write to campaign saves. Leaving it or reloading ends the attempt.

## Expedition walkthrough

1. Walk through the arch with W, steering with A and D. Press G for route assistance. At the vehicle, press E to board. The five-minute clock starts now.
2. Press M for field forecasts and estimated round-trip water. Choose Ember Flats and follow the route. Steering takes over from guidance. S reverses and Space brakes. Drag to look and double-click to reset the camera.
3. Press E in the field to mine. The hold fits 100 spice. Hold F during worm sign for three sonic pulses, each consuming one water. Alternatively use T and drive at least 14 m from the decoy. Hold Q to watch the approach while moving.
4. Press R to return through the gate. Check the scale reading against your cargo. Reject the altered entry to secure the real deposit. L opens the mission ledger. Esc pauses the expedition.
5. Repeat at Silt Valley or Crown Ridge. Deliver 200 to launch one evacuation flight for 40 people. A lost vehicle costs its cargo, while deposits remain safe.

## Arrakis Pulse

The simulation predicts rupture from vibration and drilling rate. Contact estimates assume the harvester stops moving. The assisted driver uses A* with a moving worm penalty and clearance around rock and gate geometry. The field recommendation scores available cargo against travel distance, drilling water and seismic risk. Water estimates exclude detours and pulse costs. The 3D recommendation can suggest a trip that exceeds your remaining water or time. Check the round-trip estimate before leaving the depot. The first delivery simulates a changed scale report and verifies it against the local SHA-256 event chain. This demonstrates integrity checking in a game. A client able to rewrite and rehash the entire history could bypass it.

Three.js supplies the scene graph and accelerated renderer. A software triangle rasterizer uses the same meshes on browsers without WebGL 2. It trades resolution and frame rate for compatibility. The 3D world uses procedural geometry and materials. The cinematic stills appear on the menu, guide and end screens. For best performance use a desktop browser with hardware acceleration. The offline file embeds the compiled game and local art.

## Strategy campaign

Each first clear powers one evacuation flight for 40 people. Clear five districts to rescue 200. The earlier one-map game is available under Other Modes → Classic.

## Commander’s field manual

Start a new campaign, select a district and view its briefing. Drag the globe, use the arrow keys while focused on it, or choose Atlas. Select a field by its marker or its forecast. Only Begin Mission starts the clock. Tab and Enter operate controls. Escape pauses a live run or goes back from menus. The settings menu includes sound, contrast and reduced motion.

1. **Move** sends the active vehicle down the cyan route. A tile takes 320 ms and one water. Only one harvester operates at a time.
2. **Mine** costs one water and 650 ms. Digs on one visit multiply the base yield by 1, 1.5 and then 2 for every further dig. Cargo is at risk until delivered.
3. **Scan** costs an action and zero water. It shows local risk for three actions. The Crimson Wastes and Better Sensors also show movement predictions.
4. **Worm sign** freezes the strike footprint for five actions. Each tile, scan or dig counts. Reading the warning consumes time only. The fifth move resolves before impact. Base, safe rock and tiles beyond the marked sand survive. Compare your remaining actions with the retreat distance before taking another load.
5. **Retreat Now** travels to shelter or the nearest clear sand. It does not bank cargo. **Return** from shelter includes any indicated zero-water scans to ride out the strike, then drives home. A loss destroys carried spice and one vehicle. Delivered spice stays banked.
6. **Return** banks cargo on arrival. Deliver at least 200 in five minutes. A storm, losing the fleet, exhausting water or lacking enough water for another expedition ends the attempt.

Pause, Intel Breach and the journal stop the mission clock. Recommendations use a rule-based forecast. A* searches four-connected traversable tiles with Manhattan distance and a tile cost of 1 + 10 × risk. The advisor rehearses up to three digs, escape and return on copies of the state, weighing quota, time, water and exposure. Estimates can change with a new scan, track motion, storm closure or suspect reading. An unaffordable detour falls back to a shorter route if possible.

## The five districts

| District | Decision |
| --- | --- |
| The Last Harvest | The most recently delivered field loses 40% of its yield until you deliver from another. |
| The Shattered Basin | Pick the unstable pass or longer shelf before dispatch. The amber line previews the route after the eight-action closure. |
| The Crimson Wastes | A hunter follows vibration and a second worm patrols the rich field. Scan for their next two predicted positions. |
| The Silent Fortress | Compare the independent tremor reconstruction and terrain evidence with the report. Accepting a false one biases advice. Rejecting an honest one costs three actions of advance forecasts. |
| Doomsday | The front advances with 180, 90 and 30 seconds remaining. Each successive corridor gets a six-action warning. Unsafe closures are deferred. |

## Three-minute judge walkthrough

Use **Demo Profile** on the title screen, then **Continue Campaign**. This starts a separate session with seed 628, unlocked destinations, three salvage and no equipment installed. Exit and re-enter Demo Profile to repeat. Keep the standard loadout for these exact numbers.

| Time | What to do |
| --- | --- |
| 0:00–0:30 | Show the globe and select district 01. View Briefing → Field B → Begin Mission. Compare 15 planned tiles against 9 direct on the heatmap. |
| 0:30–1:05 | Move. Mine twice. Compare the false reading with the reconstruction and choose Quarantine Reading. Mine a third time. You have 108 aboard and zero delivered. Five actions remain and escape costs four. |
| 1:05–1:35 | Retreat Now. Scan once on rock, then Return. The depot banks 108. The new B projection drops to 65. |
| 1:35–2:10 | Select Field C and Move. Mine twice, Retreat Now, then Return. The game handles the remaining shelter scan. The launch records 208 delivered, 17 water, three vehicles, 40 passengers and three new salvage. |
| 2:10–2:35 | Review Decisions → Tamper Record. Record 3 turns red. Close and reopen the journal to show that the actual run still validates. |
| 2:35–3:00 | Close the journal, open Garage and install Quieter Engine. Go back to the globe and show the alternate pass in district 02. |

For the original mission, choose Other Modes → Classic. Use the same first B trip, then repeat B with three digs, retreat and return for 216. To demonstrate loss, scan five times on the deposit during a warning. The demo tools are available in Classic and the demo profile. Trigger Worm Warning requires exposed sand and an idle vehicle.

## Progress and equipment

The versioned local save records district IDs, best ranks, salvage, purchases, installed gear, preferences, local results and a base checkpoint. Continue Campaign restores the last safe base state, including the clock, already spent water, mission journal and map changes. An interrupted trip restarts from that checkpoint. Retry starts the district fresh. Selecting New Campaign asks before replacing an existing campaign. Settings → Reset local data clears saves after confirmation. Corrupt, obsolete or inaccessible storage produces an in-memory fallback and a recovery notice. Saves do not sync between devices or origins.

Each first district clear grants three salvage once. Each part costs two. Re-equipping owned parts is free. New missions use the new kit. A resumed checkpoint keeps the launch kit. Engine, tank and sensors have their own slots. The remaining three parts share one utility slot.

| Part | Effect |
| --- | --- |
| Quieter Engine | Travel vibration falls from 3 to 2 per tile. |
| Larger Tank | Starting water and capacity rise to 115. |
| Better Sensors | Scan lasts five actions and shows predicted directions. |
| Water Recycler | Reclaims up to four water per delivery, capped at capacity. |
| Decoy | Diverts uncommitted tracks for three actions once per mission. |
| Emergency Lift | Returns a vehicle to base once and forfeits all its cargo. |

## Other modes and integrity

Endless changes sectors, increases worm pressure, refills water and carries the remaining fleet forward. One vehicle is repaired after every third clear, up to three. Daily uses the UTC date and a standard loadout. Local Records stores up to 60 recent results and sector milestones on the current device. Sandbox can change the seed, region, water, fleet, richness, worm count and storm speed. Extreme custom settings can make a quota impossible. Demo and Sandbox do not earn real progression or ranked results.

The journal is a SHA-256 **integrity demonstration**. It hashes versioned records, command messages, resource snapshots, seed, loadout and the previous digest. Validation locates the first invalid record. Tamper Record edits a disposable review copy. A browser owner can recompute a local chain. There is no remote authority, server-side anti-cheat, global ranking or trained AI.

## Project guide

- [src/basin/sim.ts](src/basin/sim.ts) runs the expedition, route search, extraction, vibration forecasts and delivery audit. [tests/expedition.test.ts](tests/expedition.test.ts) covers the two-trip rescue and failure cases.
- [src/basin/Basin.tsx](src/basin/Basin.tsx) handles controls and displays. The 3D scene, meshes, software renderer and sound live in the same folder.

- `src/missions.ts` contains scenario definitions and seeded variations. `src/game.ts` holds the simulation, A*, route rehearsal, tremors, sensor reconstruction and closures.
- `src/profile.ts` handles rewards and persistence. `src/ledger.ts` validates and links entries.
- `src/Campaign.tsx`, `src/Planet.tsx`, `src/mission.tsx` and `src/Map.tsx` connect menus, globe, mission and debrief. The globe uses a software-projected textured sphere on Canvas with a flat alternative. Animation does not control outcomes.
- `public/` contains local game art. `licenses/` contains dependency and font notices. `VERIFICATION.md` records the tests and browser checks.

## Photographic edition

See [ASSET-SOURCES.md](ASSET-SOURCES.md) for the 16 uploaded files, three additional images and credits. The JPEGs and WebP are served locally. `src/Crew.tsx` describes portrait crops. `src/cinema.css` layers the photographs underneath the real map and instruments. The standalone generator embeds local files, including assets referenced only by CSS. Credit links are optional and require a connection.

If a checkpoint exists, **Continue Campaign** resumes it and **Campaign Map** lets you inspect another district. Beginning a different district replaces the active checkpoint. When all five are cleared the evacuation total on the menu links to the summary.
