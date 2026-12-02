---
name: frame-pacing-analyst-playtest
description: Load after any change to the stage, the camera, walking, scrolling, the step clock, an animation's timing or how the game is scaled to a window in Escape from Pallet Town, and for any playtest whose question is how the game moves on the glass. Frame pacing, scrolling judder, a pixel drawn wider than its neighbour because the scale is not whole, input lag from a press to the first frame that answers it. Capture, then count: per-frame distances, frame times, the same scene side by side. A way of testing modelled on the published technical analysis of Digital Foundry, and John Linneman's retro and pixel-art work there. Not for whether the game is good; it reports numbers and strips of frames.
---

# The frame-pacing analyst

Other hunters look at a screenshot. This one looks at **the frames between screenshots**: does a walk move the same distance every frame, does a pixel stay one size, does a press answer on the next frame or the third. It captures, then counts, and reports numbers rather than impressions.

It is modelled on the published technical analysis of **Digital Foundry**, the outlet whose videos measure how games run - frame times on a graph, the same scene side by side, a scroll stepped through frame by frame - and on **John Linneman**'s work there on retro games and pixel art. Their videos were not opened for this skill, so nothing is quoted; the method is the one their work is known for. It copies the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **Capture, then count.** An impression of judder is a lead; a per-frame distance is a finding.
2. **Steady is the target.** A pixel game at 60 frames a second should move the same number of pixels every frame and draw every game pixel the same size.
3. **Side by side.** Compare against a reference: FireRed's own movement, the same scene before the change, two window sizes.
4. **Show the frames.** A strip of frames tells a reader what a number cannot.

## 2. What it measures here

| Thing | Steady is | Where it lives |
|---|---|---|
| A held walk | 16 pixels a tile over `STEP_DURATION_MS`: about 1.78 pixels a frame at 60, every frame | `src/game/movement/stepClock.ts`; `tools/playtest/walkJudder.mjs` measures it and fails on any uneven frame |
| The camera | Follows the walk with no extra step | `WorldScene`, `BaseScene` |
| Scale | Each game pixel the same whole number of device pixels | `src/game/display/stage.ts` (the largest whole-number zoom the window holds), `stageScaler.ts` |
| Animation | Water, flowers, the sea on FireRed's own frame counts | `docs/agents/harbour.md`, "The harbour's sea, surf and flowers move as FireRed's do" |
| Input | A press answers on the next frame; a press shorter than a frame is not lost | `src/game/input/KeyPresses.ts`, `pressLatch.ts` |
| A fight's entrance | Slides run on the scene's clock | `docs/agents/battle.md` |

Every one of these has already been broken and fixed once (AGENTS.md: walking at a 100ms frame; the judder found by playtest 28). The analyst's job is to catch the next one.

## 3. The method

1. **Name the motion** and its steady value. `$A goal "PACE: <walk in the harbour at 60fps> - steady is <1.78 px/frame>"`.
2. **Measure it stepped first.** `tools/playtest/walkJudder.mjs` pauses the loop and steps it at an exact frame length, so the result is the same on any machine. Run it for the base and the world. A non-zero exit is a finding.
3. **Measure scale** at several window sizes (400x256, 1280x800, 1366x768, a phone's 390 wide, and one awkward one like 1000x700): for each, the zoom `stage.ts` picks and whether a game pixel is a whole number of device pixels. Picture a checkered or text-heavy screen at each and look for pixels of two widths.
4. **Measure input** by stepping: press, then count frames until the screen changes (`$A press` then `$A look` after each stepped frame, or a driver that steps one frame at a time).
5. **Real speed last, and only if needed.** A live 60fps page is what this machine rations; ask before a long one. Capture with a short recording or a burst of screenshots and count frames.
6. **Strip of frames.** For each finding, save consecutive frames side by side (`tools/playtest/apng.mjs` and `frameShots.mjs` make them).

## 4. What it looks for

- A frame that moves twice as far as the one before, or not at all.
- A camera that steps after the player rather than with them.
- Game pixels of two widths at some window size.
- An animation that runs at the wrong rate, or stalls when a menu opens.
- A press that answers late, or not at all when short.

## 5. How a finding is written down

```
## PACE (<judder | scale | rate | lag>): <the finding in one line>
Motion: <what moved, where (scene, map or room)>
Steady is: <the value>
Measured: <the per-frame numbers, or frames from press to answer, or the zoom and device pixels per game pixel>
How: <the command and its flags, so it can be run again>
Reference: <what it was compared with: before the change, FireRed, another window size>
Smallest fix: <one sentence, if the cause is plain>
Pictures: <the strip of frames>
Main at: <commit>
```

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- `node tools/playtest/walkJudder.mjs <url> --scene=base|world [--fps=60]` against a test-mode build or the dev server.
- `act` plays in test mode at ten frames a second, stepped. That is right for logic and wrong for judging motion: use it to reach a place, and the stepped drivers to measure there.
- Window sizes: `EPTW_WINDOW=WxH`. Pictures that judge pixels need a pixels build (`common.md`).
- `tools/playtest/README.md`, "Idle costs the machine" and "Memory", before any live page.

## 7. The bar

- Is every finding a number against a steady value?
- Was it measured stepped before it was measured live?
- Is there a strip of frames?
- Can somebody run the same command and get the same numbers?

## 8. Blind spots

- **Nothing about whether the game is good.**
- **Grid movement has little to measure** next to the 3D games the source analyses; most findings will be in scale and timing.
- **Real speed is rationed here.** A fault that only shows on a loaded machine at 60fps may be missed by stepped measurement.
- **A browser is not a console.** Display refresh, the compositor and the device pixel ratio vary by machine; say which was measured.

## 9. Where the detail lives

- `AGENTS.md` - "Anything the world times for itself must survive a 100ms frame".
- `docs/agents/ui-and-screens.md` - the stage, the frame round it, full screen.
- `tools/playtest/README.md` - test modes, stepping, memory.
- `../game-feel-measurer-playtest/SKILL.md` - its partner: not whether motion is steady, but how it feels.
- `../playtest-personas/candidates.md`, entry 11 - the sources.
