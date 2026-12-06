# A search on a phone parts its two ways to take

On a keyboard, a search's foot has a keycap at the head of each instruction: `[1-2] TAKE [SPACE] ALL`. A phone has no number keys, so under touch play the first becomes TAP ONE TO TAKE. A phone also draws the line as one text with no keycaps (`ui/keyedLine.ts`), so MEOWTH'S HOARD, mission 2's cache, read "TAP ONE TO TAKE [OK] ALL" as one sentence. Under touch play the two are now parted by a dot, as every keys line is: "TAP ONE TO TAKE · [OK] ALL". The keyboard's line is unchanged.

| Before (`main`) | After |
|---|---|
| ![](before-panel.png) | ![](after-panel.png) |
| ![](before.png) | ![](after.png) |

Both come from `tools/playtest/ai-player/act` with `EPTW_DEVICE=portrait` (412x915 at 2.625x) on `VITE_EPTW_TEST_MODE=pixels` builds, at MEOWTH'S HOARD on a new save's second raid. The whole screens are shown at half size. The before raid was played from a brand-new game by touch; the after raid starts from a save with mission 1 done. The hoard's other finds are rolled per raid, which is why the rows differ.
