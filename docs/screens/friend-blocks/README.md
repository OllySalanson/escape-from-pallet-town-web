# RAID WITH A FRIEND is four starting blocks (23 Dec 2026)

A room is four players and its code is four letters, so the screen is four starting blocks at the edge of
the pit with a letter on the front of each, and everybody in the room is stood on one. SAM used to sit in
a page of rows reading "Nobody else is in yet.", and JO, who had just typed the code, pressed OK and was
thrown out by the only button there.

![SAM makes a room, plays with CHARMANDER, and JO runs in and hops up beside them](film.gif)

| | Before | After |
| --- | --- | --- |
| At the board | ![](before-1280x720-board.png) | ![](after-1280x720-board.png) |
| Waiting | ![](before-1280x720-waits.png) | ![](after-1280x720-waits.png) |
| JO is in | ![](before-1280x720-joined.png) | ![](after-1280x720-joined.png) |

| A friend who has jumped leaves the way open | CHARMANDER goes off along the blocks and looks round |
| --- | --- |
| ![](after-1280x720-jumped.png) | ![](after-1280x720-plays.png) |

| JO's phone, before | After, typing | After, in | A tall phone, long names |
| --- | --- | --- | --- |
| ![](before-375x667-joined.png) | ![](after-375x667-types.png) | ![](after-375x667-joined.png) | ![](after-412x915-joined.png) |

| 1024x768 | A phone on its side |
| --- | --- |
| ![](after-1024x768.png) | ![](after-915x360.png) |

Two ways that were not taken: a sign-up sheet on the board with a line for each name, which is a page of
rows again; and a campfire with logs to sit on, which is a lovely place to wait and says nothing of a
code or of jumping.

Made on GitHub's machines from this branch, the before pictures from the `main` it was started on:

```
node tools/playtest/filmOnline.mjs <driver> <out dir> --before
```

where the driver plays `tools/playtest/friendBlocks.mjs` at `--window=1280x720 --device=small`,
`--window=1024x768 --device=portrait --names=PROFESSOR,WILHELMINA` and `--window=800x600
--device=landscape`, with `--before` for the build from before, and `--moves` for the film. The two
players are two tabs of one browser on the local stand-in, with a save each.

## A code with an F in it (24 Dec 2026)

`letter-f-before.png`, `letter-f-after.png`: N, X and F typed on a keyboard. The F
opened FEEDBACK over the blocks, and nearly one code in five has one. The room keeps
its F now (`MenuOverlay.ownKeys`), and FEEDBACK is still on its tab.
