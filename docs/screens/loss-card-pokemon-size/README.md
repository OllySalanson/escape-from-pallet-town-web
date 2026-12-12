# A Pokémon waiting where you fell fills its square

The phones bug hunt (12 Dec 2026, F2): on a phone held upright, the loss card's pile cells close up to 20 game pixels. An item's 16-pixel icon is drawn a pixel to a pixel there, but a Pokémon's 32-pixel party icon was drawn at half size. That made the PIDGEY caught before the fall a smudge about eight pixels high, beside a Medicine Bag that filled its square.

It is now drawn at the game's own pixel, as the items are. The frame is centred on the rows its figure stands in and cut to the cell, so PIDGEY is whole and as big as the things beside it.

- `before-phone.png` / `after-phone.png`: the whole card at 360x740 (`narrow`, pixel ratio 3).
- `before-pile.png` / `after-pile.png`: the piles from the same shots, cut out and doubled.

How they were made: `tools/playtest/lossCard.mjs <test-mode build> <dir> --phone=narrow` lost a new save's first raid and wrote its `report.json`. A PIDGEY (`{"name":"Pidgey","dexId":16,"level":3,"currentHp":3,"maxHp":15}`) was added to the report's `waiting.pokemon`, as in the bug hunt's loss. `tools/playtest/lossFrames.mjs <build> <report> <dir> --phone=narrow --every=4000 --for=8000` then played that report on a `VITE_EPTW_TEST_MODE=pixels` build of `main` and of this branch, and the 8-second frame was kept. The crops were cut with `ffmpeg -vf "crop=560:260:450:850,scale=1120:520:flags=neighbor"`.
