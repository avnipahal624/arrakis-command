# Arrakis Command

A 3D survival game for **Track 2 · Arrakis Pulse – The Spice & Sand Protocol**. Deliver 200 spice in five minutes, with three harvesters and a limited water reserve. The clock starts when you board.

![Windward Gate](public/assets/basin/gate.webp)

## Start

Use a recent Node.js release with Vite 7 support, such as Node 22.12 or later.

```sh
npm ci
npm run dev
```

Open the development URL. Choose **Start expedition** to earn progress. **Demo mode** or the URL parameter `?demo=1` puts you outside Windward Gate in the starter vehicle configuration and skips the introduction. Demo runs award no XP or credits.

Run `npm test` for the simulation tests. Use `npm run offline` to typecheck, build the static site in `dist`, and produce a self-contained `Arrakis-Command.html` you can open locally. The game uses Three.js with a CPU fallback. Low resolution is available in Settings. Speech and save availability depend on the browser.

## Two-trip walkthrough

1. Walk through the castle with **WASD**, or press **G**. Drag to look, double-click or press **C** to recenter. **E** boards Alpha.
2. Press **M**. Preview each field, then select Ember Flats and compare both paths. Click a tile to inspect its cost. Choose **Follow route** or drive manually. Steering cancels autopilot. Space brakes. **X** scans the surrounding tiles.
3. Check the reported tremor against the reference. A difference above four percentage points indicates a false reading. A mistake costs 12 seconds.
4. At the field press **E** to drill. Watch the projected vibration and countdown. Hold **F** for three sonic pulses or press **T** and move 14 metres away from the thumper. Pulses cost one water each. Each dig costs two.
5. **R** returns to the weighbridge. Reject the entry with a mismatched hash. A wrong choice costs 10 seconds. Verify chain costs five seconds unless Mirel is active. Press **L** to inspect signed-off records during play.
6. Take a second load from Silt Valley. The debrief includes prediction outcomes, rewards and a map replay. **Esc** pauses gameplay. Use the pause or debrief menu to restart.

## What the intelligence system does

| System | Implementation |
| --- | --- |
| Forecast | Estimates time to a nominal 65% vibration threshold under continuous drilling, using heat, field sensitivity, safe time, vehicle noise and regional conditions. Actual ruptures use a randomized 61–69% threshold. Confidence is the fraction of 21 simulated sensor offsets that agree within 1.1 seconds. It is a heuristic, not calibrated against real observations. |
| Scorecard | Once a drill forecast enters warning range it opens one warning window. A rupture before the forecast deadline plus 1.1 seconds confirms it. Expired warnings count as false alarms, including interventions. Precision uses resolved warnings only. |
| Planning | A* searches an eight-metre grid with diagonal moves, wall clearance and rock checks. Fastest minimizes travel distance. Safest weights distance by regional exposure and active threats. Route costs and travel times are estimates. The advisor ranks affordable full loads by yield relative to water, exposure and field risk. The return deadline assumes continued drilling at the current location. |
| Visibility | Known beacons remain visible. Movement and scans reveal nearby terrain and the heat layer. Sandstorms interrupt heat readings for a few actions. In Stormwall Pass the radar also goes dark. The navigation solver uses the underlying terrain. |
| Integrity | Local SHA-256 records link to the previous digest. The audit challenges the player with a modified copy. Verification also checks accounting and water consistency. Integrity is the fraction of valid records. This is a local simulation. Anyone controlling the client could rewrite the complete ledger or save. |
| Replay | Timed position and event samples reconstruct the route, resources, worm sightings and decision points on a map. The replay belongs to the current run. |

## Progression

Every 150 XP advances one level. Spice deliveries, confirmed defenses, security checks, remaining water on a win and keeping the fleet intact earn XP. Credits purchase shared upgrades and the Whisper. Regional selection, owned vehicles, crew, settings, XP, credits and completed regions stay in this browser on this device. Clearing storage resets them. The standalone file and hosted game have separate storage.

| Level | Region | Rule |
| --- | --- | --- |
| 1 | Windward Gate | Introductory route |
| 2 | Ember Flats | Higher vibration |
| 3 | Silt Valley | 20% less starting water |
| 4 | Crown Ridge | Extra rock corridors |
| 5 | Saltglass Reach | Audit every delivery |
| 6 | Stormwall Pass | Frequent storms and radar outages |

The world map, ledger, replay and garage belong to this expedition. Only the chosen region is loaded for play.
