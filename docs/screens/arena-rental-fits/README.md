# THE BATTLE ARENA's rental page stands whole

The rental page's side boxes, YOUR THREE and the bout box, are a column the card strip covers at its foot.
- At 1280x720, the practice run's pay line (PRACTICE: ONLY TODAY'S FIRST RUN PAYS) lost its second row under the strip.
- At 1920x1080 a menu is 532x320 game pixels, a shallow screen:
  - half the bout box went under the strip, with the foe's party and what the run pays;
  - so did the bill's PUT IT BACK;
  - TODAY'S PAIR ran under the boxes.

The fixes:
- At every size, FIGHT stands in YOUR THREE's heading row, and the foe's party icons give up their empty rows.
- On a shallow screen:
  - the boxes and the bill close up;
  - a slot is its icon alone, since the cards below carry LEAD, 2 and 3 too;
  - a card's picture gives up its empty rows;
  - TODAY'S PAIR names the two Pokémon without their icons.

- `before-*.png`: `main` at `0aeda023f`, with #1251's fix that stops the page scrolling.
- `after-*.png`: this branch.

`loan` is `04-three-on-loan.png` (a scored run) and `practice` is `06-start-again-same-three.png`, from `node tools/playtest/arenaCups.mjs "http://localhost:<port>/?testmode=pixels" <out> --window=<size>` against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`).
