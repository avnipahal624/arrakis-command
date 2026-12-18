# Release checks

## Automation

Run `npm test` and `npm run offline`. The test suite covers a complete expedition in each region, planner costs, manual controls, castle collision, scanning, storms, diversion, combat, fleet loss, timeout, water exhaustion, sensor decisions, correct and expired warnings, progress awards, crew and equipment effects, hash verification, impossible claims and randomized forgery categories.

With the starter Hauler, a fixed random sample of 0.43, direct returns, immediate combat and correct checks, measured mission times ranged from 2 minutes 57 seconds to 3 minutes 29 seconds across the six regions. These are simulation times. Menus and puzzles pause the clock, and incorrect decisions or paid hints reduce remaining time.

## Browser checks

Tested the menu, garage turntable and crew portraits at 1280 × 720 in a browser. Entered the gate, boarded Alpha, compared routes, probed a tile, followed a route, checked speed and scanned. Used deterministic simulation checkpoints to check the worm banner, eight-row audit, wrong-pick penalty, paid verification, delivery, successful debrief and replay. Rechecked the worm view after moving the warning.

Physical projector, additional laptop, speaker output and installed speech voices still depend on the presentation hardware. The software fallback can run slowly on constrained devices. Test the actual setup before judging and switch on low resolution if needed.
