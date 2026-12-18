# Windward Gate verification

All 42 tests passed, including five new expedition tests. TypeScript, Vite and the standalone HTML build passed. The new tests exercise automatic navigation to all fields, manual movement, collision, dismount, pause, vibration forecast, sustained fire, decoy diversion, vehicle and water loss, a forged deposit and a two-trip victory.

Chrome played the 3D mission with the software renderer. The successful run reached Ember Flats and Silt Valley, repelled two worms, rejected 160 on the scale against 100 in the hold, banked 200 spice and evacuated 40 with 28 water left. An earlier attempt lost a harvester and its cargo. The strategy campaign still displayed the previous completion record. The final shading pass was checked from the depot into the basin. WebGL 2 acceleration and physical touch devices were not available for browser testing.

## Archived verification for the strategy game

# Photographic edition verification

## Tested on this revision

All 37 Vitest tests passed before and after the artwork changes. TypeScript and the production and offline builds passed. The simulation, persistence and journal modules were preserved. All 16 supplied files matched the SHA-256 digests of their originals. All 19 local images were found as embedded data in the standalone HTML.

Chrome checks were distributed across 1280 × 720 and 1440 × 900, plus a 1363 × 936 preview. The coverage included the menu, settings, records, reset confirmations (cancelled), globe, atlas, garage, every district briefing and live map, pause, checkpoint resume, report investigation, worm decision, journal, success and failure reports, and the completed profile’s campaign summary. All five regions were opened. The campaign demo was completed in the first region. The earlier full campaign walkthrough is documented separately below.

- Installed Larger Tank in the demo garage and confirmed 115 water in the Basin. Restored a pre-upgrade test save with 24 delivered, 65 water and one closed pass. Opened a different district, checked its checkpoint warning and switched back without replacing the save.
- Compared the 15-tile detour with the 9-tile direct route. Tested quarantine and trust. Scans on exposed sand destroyed the load and vehicle. Three losses ended Classic. Tampering highlighted record 3 and reopening the journal verified the unmodified original.
- Won the demo with 208 delivered, all three vehicles and 17 water. Tested the Daily Challenge with reduced motion and high contrast. Taking the fourth dig used the spare action and four moves reached rock at zero. The final result was 216. Launched Endless and tested Sandbox timeout at triple storm speed. Play Again reset the timer, fleet, cargo and water.
- Played through the standalone file served unchanged over localhost, under its own restrictive content policy. Won the 208-spice demo and verified the journal. After final CSS adjustments to feather the worm and frame the base, replayed to the first bank of 108. The network adapter remained enabled. File-origin persistence, other browsers and phone layouts were not verified.

---

## Earlier campaign release verification

## Automated checks

The original 17 tests passed before refactoring. The final Vitest suite passed all 37 tests in three files. TypeScript, Vite production bundling and generation of the standalone document succeeded. Run `npm test` and `npm run offline` to reproduce.

- A* detours, blocked and unreachable cells, alternate shelf selection, affordability, depletion, time limits and forecast isolation.
- Movement, greed, unbanked cargo, safe rock, last-action survival, automatic shelter scans, loss, victory, clean resets and storm speed.
- Seeds 1 through 100 in each of Campaign, Daily, Endless and Sandbox. Each case checks all three deposits for reachability and actually banks a Field B load with the original fleet intact. Five campaign seeds also complete all five districts.
- Independent worm movement and cooldowns, closures, reporting errors, equipment effects, save round-trips, malformed saves, one-time rewards, mode isolation, invalid Sandbox values and the exact demo path.
- SHA-256 linkage and first-error detection for edited and malformed records.

## Chrome play tests

Used the live game at 1280 × 720 and 1440 × 900. The checks were distributed across those sizes. Played Classic before changing the simulation, then replayed both B trips for 216 with three survivors. Saw 15 tiles against 9 direct, carried 108 on safe rock, scanned, returned and verified banking on arrival. Trusted a false reading and saw the direct route. Ignored strikes by scanning, lost all three loads and harvesters, and used Play Again to verify a clean start. A modified journal copy failed on record 3 and the original verified again.

Completed all five campaign launches on seed 197044 and viewed the 200-passenger summary. Installed the engine and saw travel +2 in the reconstruction. Replayed the Basin with 204 delivered and 69 water, with no duplicate rewards. Took the longer shelf, banked 24, left base, then reloaded and restored 24 banked, 65 water and one closed pass. Tested a genuine signal, two suspicious reports, the twin tracks, and storm timeout in accelerated Sandbox. Opened Daily and launched Endless. Tested the flat atlas and globe.

An early return from rock once reentered the strike area. The corrected order announces its shelter scans. Replaying the same Fortress sequence safely banked 204 with three harvesters. A regression test covers it.

Served the single HTML file untouched through the local preview. The document blocks external scripts, connections, styles, fonts and images via Content Security Policy. Checked embedded images, completed an upgraded Basin run with 216 and a fresh demo run with 208, and tested disposable tampering. This check used the document’s own network restrictions. The operating system network adapter remained enabled.

Browser coverage was desktop Chrome. Exhaustive gear combinations, other browser engines, mobile layouts and operating-system-level offline tests were outside this verification.
