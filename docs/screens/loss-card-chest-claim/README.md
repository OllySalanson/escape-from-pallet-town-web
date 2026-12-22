# A lost raid's Potions, looked for in THE CHEST

The phones bug hunt (12 Dec 2026, F1): a newcomer loses a first raid. The loss
card flies the Potions THE LOCKER held into THE CHEST. Then YOUR THINGS opens on
"The chest is empty.", with those Potions in the next raid's Satchel beside it.

The Potions really are at home. The default packs the chest's medicine and a few
Poké Balls into the next pack (`DeploymentFlow.packMedicine`, the captain's rule
of 23 Sep 2026), so the chest is drawn packed out. The chest's pane now says
**All packed for the next raid.** whenever it draws nothing because the pack
holds what it had. It says "The chest is empty." only when nothing is packed
either.

| | The loss card | YOUR THINGS straight after |
|---|---|---|
| Before | ![](before-loss-card-360.png) | ![](before-things-360.png) |
| After | ![](after-loss-card-360.png) | ![](after-things-360.png) |

The two raids were lost in different ways (one card names 3 Potions and one names
2), because what finds the team first is not fixed. The chest's line is the change.

## How they were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served
with `python3 -m http.server`. Each picture comes from one run of

    node tools/playtest/lossCard.mjs http://127.0.0.1:<port>/ <out dir> --phone=narrow --things

That is a new save's first raid, lost, at 360x740 as a narrow Android phone held
upright. `--things` then opens YOUR THINGS in the harbour. It fails if the chest is
called empty while what came home is packed out of it, or if anything that came
home is missing from the screen. Before the fix it failed on both. After the fix
it passes.
