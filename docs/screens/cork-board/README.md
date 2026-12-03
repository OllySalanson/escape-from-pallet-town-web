# Oak's cork board is picture slips

The captain, 3 Dec 2026, of calling Oak and "that whole design of the
objectives": "I feel like just getting walls of text isn't a good way to achieve
that ... it's just way too wordy, way, way too wordy." On the design board he
picked the cork board as picture slips (question 4). This is that board, and
the DONE stamp that closes a job.

## Walking up to the board

It read every notice out, a box at a time: nine boxes for one job, one favour
and two rumours. It is looked at now. Each job and favour is a slip: the thing
it is about, drawn and counted; a little map of the place as this save has
walked it, with a red pin where the thing is; and the reward as the things
themselves. A favour is blue paper and a rumour is a torn scrap. Oak says one
line under the board about the slip the cursor is on. Nothing is chosen there:
the arrows look and ESC puts it away.

| Before | After |
|---|---|
| ![A dialogue box: THREE POSTS: Find my three signposts in Greystone Vale and touch each one.](before-read-out.png) | ![A cork board with a THREE POSTS slip, a blue BROCK'S CRATE slip and two rumour scraps](after-board.png) |

## What a slip can show

| | |
|---|---|
| ![THE CASE with a green BY BIKE ONLY tab and one red tag](after-case.png) | The one ride that carries the case is a green pin on the map and a green tab, BY BIKE ONLY. A red tag on the corner is a tougher hunter. |
| ![POKÉ BALL RUN with ×2 on the ball and two red tags](after-run.png) | A delivery is the thing it asks for, and how many. Two tags is a much tougher hunter. |
| ![BROCK'S CRATE with a house where its map was](after-favour-home.png) | A favour whose thing is already at base shows a house in place of the map: "BROCK'S CRATE is home! Take it to Brock." |
| ![A bare cork board](after-bare.png) | Before the first raid nothing is pinned up, and Oak says so. |
| ![The board in front of the Raid Arena's rail](after-rail.png) | While his lab is under the cloud Oak shows the same board at the rail. |

## More than the frame holds

A save that has heard many rumours has more scraps than fit. The board shows
whole rows only: it always rests with a row at its top, bare cork covers the
first row that does not fit, and the corner counts what is out of sight.

| A large window | The smallest window | The smallest window, three rows down |
|---|---|---|
| ![Two whole rows and 9 MORE](after-many.png) | ![One row and 1 MORE](after-small.png) | ![One row of rumours, 4 ABOVE · 15 MORE](after-small-scrolled.png) |

## On a phone

Played by touch only: the D-pad looks and BACK puts it away.

| Upright | On its side |
|---|---|
| ![The board on an upright phone](after-phone-portrait.png) | ![The board on a phone on its side](after-phone-landscape.png) |

## A job banked is stamped DONE

The result screen said "Job done: Find the blue case in Greystone Vale and
carry it home". It shows the job as the board pinned it up, its picture and its
name, and a red DONE stamp comes down on it as the screen answers, on a thump
the job's fanfare now starts with. A job that came home unpaid still says which
job and why, because that is news.

| Before | After | After, at 800x600 |
|---|---|---|
| ![Job done: Find the blue case in Greystone Vale and carry it home](before-result.png) | ![THE CASE, stamped DONE](after-result.png) | ![THE CASE, stamped DONE, in a smaller window](after-result-800.png) |

## What did not change

- The board across the room is still painted from the save: a slip a notice.
- Oak still says what his signposts are before the board is first looked at,
  and at the rail still says why he is there.
- M still shows the raid map.

## How these were made

A test-mode build of each side, served locally, and one headless Chromium at a
time (`tools/playtest/README.md`):

```
node tools/playtest/corkBoard.mjs <url> <dir> --raids=4 --told=stakes --errands=brocks-crate --heard=board-long-shadow,angler-red-one
node tools/playtest/corkBoard.mjs <url> <dir> --raids=4 --banked=2 --told=stakes                     # THE CASE
node tools/playtest/corkBoard.mjs <url> <dir> --raids=6 --banked=4 --stash=poke-ball:4               # POKé BALL RUN
node tools/playtest/corkBoard.mjs <url> <dir> --raids=4 --told=stakes --errands=brocks-crate --stash=brocks-crate
node tools/playtest/corkBoard.mjs <url> <dir> --raids=0                                              # bare
node tools/playtest/corkBoard.mjs <url> <dir> --rail --raids=4 --banked=4
node tools/playtest/corkBoard.mjs <url> <dir> --raids=6 --banked=4 --stash=poke-ball:4 --heard=<every rumour id> [--window=640x480]
node tools/playtest/corkBoard.mjs <url> <dir> --window=640x480 --raids=4 --told=stakes --errands=brocks-crate --heard=board-long-shadow,angler-red-one
node tools/playtest/corkBoard.mjs <url> <dir> --phone=portrait --raids=4 --told=stakes --errands=brocks-crate --heard=board-long-shadow,angler-red-one
node tools/playtest/corkBoard.mjs <url> <dir> --phone=landscape --raids=4 --banked=2 --told=stakes --errands=brocks-crate --heard=board-long-shadow,angler-red-one
node tools/playtest/resultShots.mjs <url> <dir> [--window=800x600]
```

The before pictures are the same commands with `--before` against a build of
the commit before this one. `corkBoard.mjs` walks up to the board, moves the
cursor to every slip and fails a slip off the grid of game pixels, a slip cut
by either edge of the cork, a line of Oak's that does not fit his box, or a
board that is read out. `resultShots.mjs` fails a stamp that is not down and
whole in its row.
