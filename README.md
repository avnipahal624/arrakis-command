# Arrakis Command

A 3D desert survival game for Track 2, Arrakis Pulse. Get 200 spice back to the depot before the five-minute storm clock expires. The starter Hauler carries 100, so every delivery leaves you with a decision about the next trip.

![Windward Gate](public/assets/basin/gate.webp)

## Choose a start

- **Campaign** — Open the normal edition and choose **Start expedition**. The world map, garage and crew use a browser-local profile. Keep the same browser, device and site to retain progress.
- **Judge demo** — Open the demo edition, choose **Demo mode** in the normal edition, or append `?demo=1` to the game URL. Direct launch skips the menu and briefing. You begin on foot at Windward Gate, 38 m from the starter Hauler, with 100 water and three harvesters. The demo gives no campaign rewards. Restart returns you to the same gate.

See the [three-minute script](JUDGE-DEMO.md) and the [test results and limitations](VERIFICATION.md).

## First delivery

1. Click **Walk to rig** or press **G**. Press **E** to board. This starts the mission clock.
2. Press **M** to compare the fastest and safest routes. The field card estimates the round trip. The two path boxes estimate the outbound leg. At Windward Gate, choose **Ember Flats**, **Fastest** and **Follow route**. **X** scans nearby terrain.
3. For manual driving use **W / S** for forward and reverse, **A / D** for left and right and **Space** to brake. **Esc** pauses. The speaker button toggles sound.
4. When a sensor check appears, accept readings within four percentage points of the reference. Reject a larger discrepancy.
5. Tap **E** at **Mine spice**. Watch vibration, water and the worm countdown. Hold **F** while **Fire pulse** is available. With the starter setup at Windward Gate, each pulse costs one water. At **FULL**, press **R** to return.
6. At the weighbridge, reject the row whose stored and recomputed hash prefixes disagree. In the demo **Verify chain** locates the first break for five seconds. **L** opens the ledger. Only delivered spice counts.
7. Follow the next recommendation with **G**. In the tested demo it was Silt Valley. Mine and return again to reach 200. The debrief scores warnings and offers a restart.

## How to read the numbers

The route planner uses A* to compare travel distance with exposure to hazards. Water and travel time are estimates. The worm forecast uses rules based on drilling and vibration. It uses no trained AI. A warning counts as confirmed if a worm surfaces before its deadline. The scorecard describes that run only.

The ledger links local events with SHA-256 and checks resource consistency. The displayed hashes are shortened for comparison. This is an integrity demonstration. Someone with control of the client could rewrite its records.

## Run from source

Test environment used Node 24.24.0 and npm 11.21.3. From the extracted source directory run the following commands.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To check and package the game, run the following commands.

```sh
npm test
npm run offline
```

The offline command runs `npm run build` for TypeScript and Vite, then embeds scripts, CSS, images and fonts into two independent files. **Arrakis-Command.html** opens the menu. **Arrakis-Command-Demo.html** starts at the gate. Distributed copies add **-Stage5** after **Command**. The packaged pages were tested over HTTP. Direct local-file launch remains unverified. Standalone speech requires a local English voice. Radio captions are visible without speech.

See [asset credits](ASSET-SOURCES.md) and the license files under `licenses/`.
