# YOUR TEAM: a platform and a plate for every one going

The captain picked his team at the bench in a window about 1213x869, and with
four going it was "completely wrong and bugged out": Squirtle, Pikachu, Drowzee
and Doduo over three overlapping platforms, Pikachu with no platform and no
plate, the plates in a broken row, and the card over the right of the stage. Bug
B4 of the menu drag pass (four going drew two plates, and a faint white frame
hung over the left of the stage) was the same screen.

## Why it broke

Every Pokémon had a place a third of its platform's width (`flex: 0 1 132`
beside a 262-wide platform), so two ran their platforms together, three put the
first off the stage's side, and four or more stood every other one a row back
with its plate hidden until the cursor was on it. The faint frame was the
pointer's one-pixel rule (`button:hover`) round a stand's own box, a column of
sky as tall as the stage. #1028 measured six at 800x600 and 1280x800 by
whether the cards were inside the screen, which they were; nothing asked whether
the Pokémon on the stage were whole.

## What it does now

`src/game/ui/teamStage.ts` lays the stage out once it is measured: each one
going gets a cell of its own in one to three rows (the shorter rows at the
back, centred), drawn at the biggest whole number of screen pixels to the
sprite's pixel that fits, standing in the middle of the battle's own platform
cut to its cell, with its plate under it saying as much as the cell has room
for. The field stops at the card's side, so the card covers nobody.

## Pictures

`before-1213x869-<n>.png` and `after-1213x869-<n>.png` are the captain's window
with one to six going, the cursor on the last. `<before|after>-<W>x<H>-1-to-6.png`
are the other five windows, one to six left to right and top to bottom, at half
size.

Made with:

```sh
VITE_EPTW_TEST_MODE=1 npx vite build --outDir <dir>/escape-from-pallet-town-web
# serve <dir> on any port, then:
node tools/playtest/teamPlatforms.mjs 'http://127.0.0.1:<port>/escape-from-pallet-town-web/?testmode=pixels' <out> --port=<cdp port>
```

once on `main` before the change (274 faults) and once after (none).
`docs/readme/the-bench.png` was taken again with `teamShots.mjs --window=800x512`.
