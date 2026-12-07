# NEW GAME goes into the hall through the portal's cloud

**The feeling:** NEW GAME is pressed and the game takes you in at once: the title goes under the portal's cloud the whole game is about, the cloud rolls by, and it clears off the pit to show the town under it. The player feels pulled in rather than kept waiting.

## What was wrong

The art director measured it, and it is real. On a production build, NEW GAME to THE RAID ARENA's first frame took 2.3 to 2.8 seconds on this machine in the runs below, and nearly all of it is one frame: `BaseScene.create` building the hall. The title faded to black in 180ms and the black stood still until the hall was there. `tools/playtest/hallBuild.mjs` profiled the frame on an unminified build, which the profiler slows, so its parts add up to more than a production frame:

| What | Time |
|---|---|
| Composing Greystone Vale for the pit's picture (`getWorldMap`) | 0.8s |
| Painting the pit's floor, 1024 pixels square, with its cloud's edge field | 0.9s |
| Painting the stands, the steps, the podium, the mist and the rim's glow | 0.7s |
| The rest: the save before choosing, the room, the first frame's textures | about 0.6s |

None of it can simply be dropped. The vale composed here is the one the first raid uses, and a built vale is about 86 MB of heap, so it cannot be built in a worker and handed over. The painters are pure, but a worker importing them brings 430KB of the game with it, and would save at most a fifth. The title animates every frame, so the work cannot be hidden by doing it while the title is up either.

## What changes

The game's thread is busy for those seconds, but the page's compositor is not: a layer of the page moved with a CSS transform keeps moving while JavaScript is blocked. `src/game/ui/cloudPass.ts` puts the jump's own cloud (`base/cloudSheet.ts`, in the hour's light the pit paints its cloud in) over the game the moment NEW GAME is pressed. It is two layers of the sheet, the nearer flipped and see-through, each moved in whole game pixels with `steps()`. The cloud drifts while the hall is built, and once `BaseScene` has landed and drawn its first frame, the cloud clears off the pit. The hall's first look down the pit (#1626) waits for the cloud to clear, so it is seen rather than spent under the cloud. Under reduced motion the cloud comes and goes without drifting, and test mode, or a page that cannot animate a layer, fades to black as before.

To be drawn by the title before the rest of the game has arrived, `cloudSheet` and the cloud's inks moved out of `arenaPit.ts` and `harbourCloudPaint.ts` into `base/cloudSheet.ts`, which imports only `arenaHall.ts`. The sheet and the torn cloud pieces are byte-identical after the move (sha256 of both pictures, before and after).

## Measured

`node tools/playtest/hallBuild.mjs <production build> <dir>`, 1280x720, a fresh save each run, 3 seconds on the title, then Enter. Main and this change were run alternately, so the machine's load fell on both alike. "Still" is the longest gap between two screencast frames from the press until a second after the hall is up. Chrome sends a frame only when something on the screen changed.

| Run | Main: hall up | Main: still | This change: hall up | This change: still |
|---|---|---|---|---|
| 1 | 2,602ms | 2,388ms | 3,199ms | 125ms |
| 2 | 2,743ms | 2,437ms | 2,684ms | 95ms |
| 3 | 2,733ms | 2,513ms | 3,359ms | 117ms |
| 4 | 2,819ms | 2,543ms | 2,566ms | 96ms |
| 5 | 2,298ms | 2,099ms | 2,397ms | 85ms |
| **median** | **2,733ms** | **2,437ms** | **2,684ms** | **96ms** |

On main the screen changed 42 to 65 times in those three or four seconds, all of them in the title's fade or once the hall was up. With this change it changed 115 to 130 times, about every 25ms, the whole way. Those five were of this change's first version, which waited 180ms longer before clearing, so they measure the same build of the hall; the final build was timed separately, three runs: the hall was up in 2,651 to 2,809ms, and the screen was never still for more than 77 to 108ms. Building the hall takes as long as it did; the screen no longer stops while it does.

It costs one thing, and it is a look rather than a wait. On main the hall faded up from black over 160ms while its first look down the pit was already running. Here the cloud clears off the pit over 440ms, and only then does the look start. So Oak speaks about 0.44s later than he did, and that 0.44s is the reveal: the vale under its cloud, seen straight down, coming out of the cloud the player has just been through.

## Pictures

| | |
|---|---|
| `same-moments-1280x720.png` | Main above, this change below, at the same moments from the press, and then at the same moments after each run's hall was up, at 1280x720. Main's middle columns are black; this change's are the cloud, drifting. The last two columns are the cloud clearing off the pit and the pit seen straight down, where main has already begun to come down the steps. |
| `before-1280x720.webm`, `after-1280x720.webm` | The two runs the picture is cut from, each frame held as long as the screen held it, so they play at real speed. |
| `same-moments-phone.png`, `before-phone.webm`, `after-phone.webm` | The same on a 390x844 phone window. |

## Directions not taken

- **Make the build itself faster.** Painting the stands and steps in a worker during the title would save about 0.65s of the three, but only after splitting `arenaPit.ts` from `harbourCloudPaint.ts`, which drags the harbour in. Composing the vale ahead of time would stall the title for 0.8s. Both are worth doing later; neither stops the screen standing still.
- **Keep the title up until the hall is ready.** A frozen title for three seconds reads as a hang.
- **A loading bar or a spinner.** It says "wait"; the cloud is the place the player is going.

## How they were made

Production builds of main and of this change, made with `npx vite build` and served as they are published. Each was timed with `node tools/playtest/hallBuild.mjs <url> <dir> --runs=1`, run alternately five times, and with `--clip` for the pictures. A clip keeps the screencast's frames as PNGs named by their milliseconds from the press, and `clip.webm` is them held for as long as the screen held each one. The picture's frames are the last one drawn at or before each moment, shrunk to a quarter. The cloud is drawn at the game's zoom in whole pixels: a frame looked at four times over shows every cloud pixel as one 3x3 block at 1280x720.
