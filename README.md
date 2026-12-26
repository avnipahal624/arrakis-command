# Arrakis Command

A 3D desert survival game for Track 2, Arrakis Pulse. Get 200 spice back to the depot before the five-minute storm clock expires. The starter Hauler carries 100, so every delivery leaves you with a decision about the next trip.

![Windward Gate](public/assets/basin/gate.webp)

## Choose a start

- **Campaign** — Log in, create a profile or choose **Continue as Guest**, then select **Start expedition**. The world map, garage and crew use a browser-local profile. Keep the same browser, device and site to retain progress.
- **Judge demo** — Open the demo edition, choose **Demo mode** in the normal edition, or append `?demo=1` to the game URL. Direct launch skips the menu and briefing. You begin on foot at Windward Gate, 38 m from the starter Hauler, with 100 water and three harvesters. The demo gives no campaign rewards. Restart returns you to the same gate.

See the [three-minute script](JUDGE-DEMO.md) and the [test results and limitations](VERIFICATION.md).

## Commander profiles

Use **Create profile** with a callsign and a unique password of at least ten characters. Each profile starts with a separate campaign. **Continue as Guest** keeps access to the original browser save. Guest progress remains shared on that browser.

Choose **Log out** in the main menu and confirm to close the profile in this tab. During a run, pause and choose **Main menu** first. Reloading also ends the session. Other open tabs have independent sessions.

Named saves are encrypted locally using Web Crypto. Callsigns are visible in browser storage. Profiles require browser storage and Web Crypto support. Progress does not sync across devices, browsers or different site addresses. Clearing site data removes your saves, and forgotten passwords cannot be recovered.

### Profile & log

From the main menu, open **Profile & log**. Change the display name or insignia and choose **Save profile**. Your login callsign stays the same. **Switch profile** signs you out after confirmation. Select another saved callsign in the login form or create a new profile.

**Activity log** shows the last 60 events for this profile, newest first. Filter by account changes or completed expeditions and expand a mission to review results, rewards and forecast performance. It starts recording with this update. Demos and abandoned runs are excluded. Only explicit logouts are recorded. JSON exports contain the filtered events in plain text. The in-game transaction ledger is separate.

Named profiles have a **Security** tab. Password changes require the current password. Deleting a profile requires its callsign and password and permanently removes its local save and history. **Reset progress** keeps the profile and log. Guest identity and activity are shared on this browser.

## First delivery

1. Click **Walk to rig** or press **G**. Press **E** to board. This starts the mission clock.
2. Press **M** to compare the fastest and safest routes. The field card estimates the round trip. The two path boxes estimate the outbound leg. At Windward Gate, choose **Ember Flats**, **Fastest** and **Follow route**. **X** scans nearby terrain.
3. For manual driving use **W / S** for forward and reverse, **A / D** for left and right and **Space** to brake. **Esc** pauses. The speaker button toggles sound.
4. When a sensor check appears, accept readings within four percentage points of the reference. Reject a larger discrepancy.
5. Tap **E** at **Mine spice**. Watch vibration, water and the worm countdown. Hold **F** while **Fire pulse** is available. With the starter setup at Windward Gate, each pulse costs one water. At **FULL**, press **R** to return.
6. At the weighbridge, reject the row whose stored and recomputed hash prefixes disagree. In the demo **Verify chain** locates the first break for five seconds. **L** opens the ledger. Only delivered spice counts.
7. Follow the next recommendation with **G**. In the tested demo it was Silt Valley. Mine and return again to reach 200. The debrief scores warnings and offers a restart.

## Plan all deliveries

Once aboard, press **B** or choose **Mission plan** from the route desk. Planning freezes the storm clock. Pick a first stop or leave the choice open. Set the water reserve you want to keep. Select a priority and click each trip to see its vibration trace.

- **Beat the storm** minimises estimated elapsed time.
- **Save water** minimises travel, extraction and pulse water combined.
- **Avoid worms** minimises predicted worm encounters, then time spent exposed to hazards.

**Start plan** sends the rig to the first stop. Press **E** to drill, use **F** or **T** when threatened, then press **R** to return with the planned load. After delivery, **G** starts the next assigned trip. A manual route selection replaces the plan. **B** lets you replan or clear the orders. The guard checks the next dig against time, return water and your reserve. Driving detours and firing can still spend that reserve.

The planner checks up to four return trips. It tests fast and safe paths with standard or quiet drilling, loading to the field, hold or remaining objective limit in whole digs. Quiet mode takes 60% longer per dig and generates 7% of standard drilling vibration per second. The forecast uses a nominal 65% rupture threshold inside a 61–69% band. It simulates travel at cruising speed, steering and verification allowances, and a pulse response to each predicted breach. It assumes correct security decisions. Field depletion and the equipped vehicle affect the result. Red markers on the trace show expected worm signs. A trip can still encounter a worm near the threshold.

Driving alerts combine recent vibration samples with terrain exposure. **Space** brakes and allows vibration to fall. A warning can expire after a successful intervention. The scorecard still counts any expired warning as a false alarm.

Choose **Run report** from the debrief to compare planned and actual trips, reconcile mined spice with deliveries, cargo and losses, and review sensor and manifest decisions. **Export JSON** downloads the local run history, ledger, forecast results and sampled positions.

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
