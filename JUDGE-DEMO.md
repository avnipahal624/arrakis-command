# Arrakis Command | Three-minute judge demo

**Aim for one verified 100-spice delivery.** The full objective is 200. A second trip can run beyond the slot. Move on the game cues below, even if the clock is ahead of this plan.

## Before the timer

Load the standalone demo edition (filename ends in `-Demo.html`) or add `?demo=1` to the game URL. The normal edition also has **Demo mode**. Check for **Demo · Windward Gate**, **38 m** to the rig, **100 water**, **5:00** and **0 / 200 delivered**. The clock waits for boarding. Test the actual presentation laptop ahead of time. The packaged build was rehearsed over HTTP. Direct file launch still needs a check on that laptop.

## Show the optimisation decision

During the planning slot, press **B** after boarding. Compare **Save water** with **Beat the storm**, switch between the two trip rows and point at the vibration band. Raise the reserve until the proposed mission no longer fits. Lower it again. Select **Beat the storm** and **Start plan** for the standard first haul. This can replace the route desk portion below. Keep the route desk if the judges are focused on pathfinding. The plan estimates are conservative and can change during play.

If you finish the whole mission, open **Run report**. Compare the estimated and actual water used, the timing error on confirmed warnings and the status of the rejected manifest. Export the JSON if the judges want to inspect the run.

## Live cues

| Target time | What to do | What to say |
| --- | --- | --- |
| 0:00–0:15 | Click **Walk to rig**. When **Board harvester** appears, press **E**, then **M**. | “Our supply convoy has five minutes to deliver 200 spice. We have three harvesters and one water reserve. Today I’ll bring in the first load.” |
| 0:15–0:35 | Select **Ember Flats**. Point to the two paths and the round-trip water estimate. Choose **Fastest**, then **Follow route**. | “A* finds a route around the rocks. The cyan path reduces exposure, but it takes more water. For this short haul I’m choosing speed.” |
| 0:35–1:05 | Press **X** once. When telemetry appears, compare the two readings. **Accept** a gap of 0–4 percentage points. **Reject** anything larger. | “A bad sensor can send us running from a safe field. We compare the instrument with a reference before we act.” |
| 1:05–1:40 | At **Mine spice**, tap **E** once. When **Fire pulse** appears, immediately hold **F** until the worm retreats. Wait for **FULL**, then press **R**. | “Drilling raises vibration. The forecast is rule-based. Watch the countdown. I’m spending water to repel the worm so we can fill the hold.” |
| 1:40–2:20 | Let the return route finish. Point to full cargo and the unchanged delivered count. | “We’re carrying a full load, but the depot hasn’t accepted any of it yet. We still need enough water for the return and a clean manifest.” |
| 2:20–2:45 | At the audit, compare **Stored hash** with **Recomputed**. Click **Verify chain** once. Select the row named by **First break**. The row varies. | “Verification costs five seconds. These two hashes disagree. Rejecting that entry lets the depot reconcile the load. This demonstrates integrity checks on the client.” |
| 2:45–3:00 | Show **100 / 200 delivered** and remaining water. Press **L**. Point to the verified delivery and integrity score. End here. | “The first load is banked. The next decision is whether the water we have left can get us to a second field and back.” |

## If the timing changes

- **Ahead** — Open the ledger after delivery. Explain the difference between the sensor check and the transaction check. Skip the second departure.
- **Behind** — Shorten the commentary. Respond to the worm immediately. If still driving at 2:45, show the live ledger and describe the cargo as pending.
- **Wrong row** — A wrong pick costs ten seconds. Use **Verify chain** if still available and select the indicated row.
- **Need a clean start** — In play, press **Esc** and choose **Restart expedition**. From the debrief use **Restart**. Both put the demo back at the gate.
