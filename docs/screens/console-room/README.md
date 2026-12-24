# THE CONSOLE is your own room with the telly on (23 Dec 2026)

SAM sat down at the console in their own bedroom and got a page of brown rows: a list of games with one
game in it, a table, and a line of keys to learn. Now the lights are off and the telly is on. It plays
PALLET BLOCKS to itself, the room turns the colour of whatever is falling, CHARMANDER's head follows it
down, and the best scores in Pallet Town are on a sheet of paper taped up beside it.

![The telly warms up and plays; a row goes and CHARMANDER looks round at SAM; one press and SAM is in](film.gif)

| | Before | After |
| --- | --- | --- |
| Sat down at | ![](before-1280x720.png) | ![](after-1280x720.png) |
| Your name | ![](before-1280x720-name.png) | ![](after-1280x720-name.png) |
| The first time, with Pallet Town not answering | ![](before-1280x720-first.png) | ![](after-1280x720-first.png) |

| Small phone, before | After | Your name | Tall phone, before | After |
| --- | --- | --- | --- | --- |
| ![](before-375x667.png) | ![](after-375x667.png) | ![](after-375x667-name.png) | ![](before-412x915.png) | ![](after-412x915.png) |

| A phone on its side | 640x480 | Ten letters and the most points there are |
| --- | --- | --- |
| ![](after-915x360.png) | ![](after-640x480.png) | ![](after-1280x720-long-names.png) |

Two ways that were not taken: the whole screen as the inside of the telly, with the glass's curve round
it, which loses the room and whoever is sat beside you; and everybody round at yours, a sofa with the
names on the board sat along it, which is a crowd to walk past before every game.

Made on GitHub's machines from this branch, the before pictures from the `main` it was started on:

```
node tools/playtest/filmOnline.mjs <driver> <out dir> --before
```

where the driver plays `tools/playtest/consoleRoom.mjs` at `--window=1280x720`, `--window=640x480`,
`--device=small`, `--device=portrait --starter=squirtle`, `--device=narrow` and `--device=landscape
--starter=bulbasaur`, with `--before` for the build from before, and `--moves` for the film. A driver's
page never reaches Pallet Town's own board, so the names on the sheet are the driver's.
