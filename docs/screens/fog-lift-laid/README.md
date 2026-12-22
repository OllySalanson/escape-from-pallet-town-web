# The cloud lifting off the pit, laid on where it lifted

Coming home from a raid that walked new ground, the hall's pit rolls the old cloud back off it a step at a time, and the portal over the pit shows the same floor shrunk into its hole. On a phone at a quarter of a laptop's speed (Chrome's CPU throttled 4x at 390x844), every step held its frame 110 to 270 ms: each one read the pit's whole 1024x1024 floor back off its canvas, laid what was left of the cloud on it, and shrank all of it into the portal again. Found by the mid-range phone hunt, 9 Dec 2026.

Now a step hands back the pixels it took away (`ArenaView.thinTheFog`). The portal reads only those from the floor under the cloud and shrinks again only the hole's pixels drawn from them (`ArenaPortalView.relaidFloor`, `arenaPit.ts` `recondenseFloor`). The last step takes whatever cloud was left, so the lift ends on the floor as it is.

![Script time of each frame that took a step of cloud away, before and after](fog-lift-steps-390x844-cpu4x.svg)

| Raid 1's homecoming, 390x844, CPU 4x | Before (`main`) | After |
|---|---|---|
| A frame that took a step, median | 145 ms | 16 ms |
| The worst such frame | 267 ms | 30 ms |
| The whole lift's script time | 3,500 ms | 476 ms |

Before, a slow frame let two steps fall due at once, so it had to take both: 21 frames carried the lift. After, every step has a frame of its own (28).

Nothing on screen changes. `src/game/base/portalFogLift.test.ts` runs a lift of twelve steps through the real `thinTheFog` and two portals, one laying each step on and one reading the whole floor again, and requires the picture each puts on its canvas, and its glints, to match pixel for pixel. `arenaPit.test.ts` holds `recondenseFloor` to `condensedFloor` over whole squares, part squares and squares bigger and smaller than the hole.

## How it was measured

A test-mode pixels build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) served by `vite preview`, and one headless Chromium as a 390x844 phone at device scale 3, played by touch:

1. A new save: Charmander from Oak, JUMP IN, and raid 1 played stepped through to OUT BY WESTWARD ROAD (the Pidgey met and run from, Joy's medicine bag carried out).
2. On the result screen, `BaseScene.prototype.advanceFogLift` wrapped to time each call and count the steps it took.
3. CPU throttled 4x, the loop put on the display's own frames, OK tapped on the pad, and 40 seconds let run.

`main` was `8ed0bf0be` for the before. Nothing under `src/game/base`, `BaseScene.ts` or `ExtractionScene.ts` has changed on `main` since then. The after was this branch. This box draws WebGL in software, so the bars count the game's own script in the frame, not the frame's whole length.
