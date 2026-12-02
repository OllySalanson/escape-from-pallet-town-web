# Fresh-player polish

The small faults the fresh-player playtest of 2 Dec 2026 (a new player's first two hours on desktop) found in a fight, at the rail and on a raid, each before and after. Every picture was taken at 1280x800 in the WSL Chromium helper, on a test-mode build (`VITE_EPTW_TEST_MODE=pixels`) of this branch for "after" and of `main` at 399ec5bf for "before", by the driver named. Each driver takes `--before` to photograph an older build without asserting.

## 20 - One click on a command does what it says

`tools/playtest/battleClick.mjs`. Moving the pointer on to RUN as the commands came up and clicking once lit RUN gold and did nothing: the click fell inside the commands' arming (`RELEASE_ARMING_MS`), which holds off the second half of a double click. A row the pointer *moved* on to since the commands came up is aimed at, and an aimed click is taken at once. A click from a pointer that was already resting there, and the second click of a double click on BALL, are still held off.

- `20-before-run-lit-and-nothing.png`: RUN lit, the fight still on.
- `20-after-one-click-runs.png`: "Got away safely!"

## 21 - SPACE at the rail says what it does

`tools/playtest/railKey.mjs`. At THE RAID ARENA's rail nothing said SPACE looks down into the pit: the harbour names no key on its screen, and the bar leaves SPACE to the touch pad. Until a save has looked down once, the rail draws `[SPACE] LOOK DOWN`, as the yard draws its first keys (`LEARNABLE_KEYS` gains `rail`).

- `21-before-nothing-says-space.png`
- `21-after-space-look-down.png`

## 29 - A beaten hunter's bag falls a step back, not on the player's feet

`tools/playtest/hunterBag.mjs --from=down`. The bag was laid on the hunter's own tile, which touches the player, and drawn against their feet. It now falls a step beyond where the hunter stood, away from the player (`WorldScene.hunterBagTile`, `stepBeyond` in `trainerBags.ts`), and on the nearest free tile when that one will not do.

- `29-before-after-close.png`: before on the left, after on the right, at 2x.
- `29-before-bag-at-the-feet.png`, `29-after-bag-a-step-back.png`: the whole screen.

## 32 - A catch is watched, not read

`tools/playtest/catchLines.mjs`. The shakes have moved on by themselves since #600, but "Threw a POKé BALL at PIDGEY!" still waited for a press before the ball had landed. It now moves on by itself too, after the ball's flight (`BALL_THROWN_LINE_MS`), and only once the line is whole. The driver presses only a line that has stood still three seconds:

- before: `[pressed] Threw a POKé BALL at PIDGEY! | 1... | 2... | 3... | Gotcha! PIDGEY was caught!`
- after: `Threw a POKé BALL at PIDGEY! | 1... | 2... | 3... | Gotcha! PIDGEY was caught!`

## 34 - A box never ends on a word alone

`tools/playtest/dialogWidow.mjs`. "Dispatch case in hand. Only TAILRACE PATH will take" and then "it." on its own row. Every dialogue box now carries the word before a lone last word down to keep it company (`withoutWidow` in `ui/dialogBoxes.ts`).

- `34-before-after-word-alone.png`: before above, after below.

## 37 - The ball looked at rises clear

`tools/playtest/starterBalls.mjs --window=normal`, its third picture. Walking straight up the runner faces the middle ball from the tile under it, and the marker over the player's head stood on the very ball being chosen. The ball faced or pointed at now rises `RAIL_BALL_LIFT` pixels off the ledge, drawn over the figures, and drops back when looked away from.

- `37-before-after-ball-looked-at.png`: before on the left, after on the right, at 2x.
- `37-before-ball-under-the-marker.png`, `37-after-ball-lifted.png`: the whole screen.
