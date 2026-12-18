# Stage 5 verification | Arrakis Command

**Result** — The packaged demo completed a two-load mission in Chrome. The normal edition opened the campaign menu. Both independent HTML files ran through a local HTTP preview. Browser policy blocked direct file navigation, so double-click launch and a disconnected run remain unverified.

## Browser rehearsal

The test used the production HTML files in fixed-size browser frames. Inputs were ordinary buttons and keys. No game state was injected.

| Game viewport | Actions | Observed |
| --- | --- | --- |
| 1280 × 720 | Open demo file over HTTP. Walk to the rig and board. Open the route desk. | No title or briefing. Windward Gate, 38 m to rig, 5:00, 100 water, 0/100 cargo and 3/3 harvesters. Ember Flats estimated 30 water per round trip, or three trips at the starting reserve. |
| 1280 × 720 | Choose Ember Flats, follow the fast path, scan, accept matching 9% readings, drill, hold F and return full. | The safer alternative showed 33 m extra and 61% lower exposure. The worm view showed 5.4 s to contact and three hits left. Full cargo still counted as zero delivered en route. |
| 1280 × 720 | Compare the eight rows, verify and reject the altered movement record. Open the ledger. | First break at #32 in this run. Integrity rose from 97% to 100%. The ledger showed a verified delivery. HUD showed 100/200 delivered, 72 water, 3/3 harvesters and 3:49 remaining. |
| 1280 × 720 | Follow the next recommendation to Silt Valley, drill, repel the worm, return and restart from the debrief. | Mission complete. 200 delivered, 33 water, 3:14 elapsed on the game clock, two confirmed warnings, zero false alarms, two checks passed and 100% integrity. Restart restored the initial gate, timer, fleet, cargo, water and ledger hash. |
| 1440 × 900 | Open the normal packaged edition after the demo. Start Demo mode, walk, board, drive forward, brake, pause and restart. | The campaign still showed Level 8, 1,173 XP, 575 credits, Copper Narrows, Kestrel and Riva Tern. Demo returned to Windward Gate. Forward movement reduced the field distance and the brake stopped the vehicle. Pause restart restored the fresh gate state. |

The direct development URL with `?demo=1` also opened at the gate. No overlap was visible on the checked gameplay screens. At 1280 × 720 the route desk and audit still carry a lot of small text. Projector readability, speaker output, installed voice support and performance on a second laptop were not measured.

**Timing for presenters** — The first deposit took approximately 103 seconds of wall time from starting the walk, including browser interactions and inspection. The mission clock read 3:49 at that point. It starts on boarding, pauses during decisions and charged five seconds for chain verification. The full win time above is game time. The [three-minute presentation](JUDGE-DEMO.md) budgets for one deposit and explanation, with no promise of a full win in three minutes.

## Automated measurements

Run `npm test -- tests/demo.test.ts --reporter=verbose --silent=false` to print the measurements. The scripts call the simulation's player actions at 25 ms simulation steps. They do not edit the run's water, position, cargo or result. These figures measure game time and do not include rendering, narration or human reaction time.

Three separate one-load trials used constant random values of 0.01, 0.43 and 0.99. They included a scan, a sensor check, a worm defense, a return, paid verification and selection by mismatched hash prefix. Each delivered 100 with 71.30 water remaining and used 72.85 seconds of mission time. These cases check for regressions. They do not establish forecast accuracy.

For each campaign region the simulation used the starter loadout, a constant random value of 0.43, recommended routes, immediate decisions and manual hash comparison without scan or paid verification. Each completed two deliveries for 200 spice with 3/3 harvesters and 100% integrity. Water is the underlying value rounded to two decimals. The HUD displays whole units.

| Region | Game seconds | Nearest m:ss | Water left |
| --- | ---: | ---: | ---: |
| Windward Gate | 176.55 | 2:57 | 32.22 |
| Ember Flats | 186.75 | 3:07 | 26.22 |
| Silt Valley | 186.80 | 3:07 | 9.45 |
| Crown Ridge | 208.72 | 3:29 | 23.12 |
| Saltglass Reach | 179.70 | 3:00 | 31.69 |
| Stormwall Pass | 189.30 | 3:09 | 28.51 |
| Shale Basin | 194.32 | 3:14 | 29.38 |
| Copper Narrows | 223.40 | 3:43 | 19.31 |
| Cinder Vault | 177.72 | 2:58 | 20.09 |

Three clean runs finished just under 180 seconds. Silt Valley had the least spare water. These single trials measure a particular strategy and cannot establish the average human completion time.

## Build and standalone checks

- Node 24.24.0, npm 11.21.3. `npm test` passed 66 tests in seven files. The 14 new cases cover launch, restart, three demo variants and nine regional wins.
- `npm run build` passed TypeScript and Vite. Vite warned about the 821.48 kB minified JavaScript chunk (238.84 kB gzip) exceeding its 500 kB advisory threshold.
- `node offline.mjs` after the build produced the normal edition (2,328,873 bytes) and the demo edition (2,328,883 bytes). Each contains the script, CSS, five WebP images and four font files. Static checks found no external source or link attributes. The pages declare a policy that blocks network connections.
- The final files matched the HTTP-tested copies byte for byte. The filenames below are the build outputs. The distributed Stage5 copies use the same bytes.

| File | SHA-256 |
| --- | --- |
| Arrakis-Command.html | `e331fcff75ebe86b205bfe5dfb7e3c3946d4725212b6c372152a7dcddcb90596` |
| Arrakis-Command-Demo.html | `83aeab4511c2ceaf3044ce0a179b16211bdba9b0c7c68c8cc601fa096745e493` |
