# THE DAY-CARE's Pokémon stands on its shadow

The cynic's row 26: in the paddock, Squirtle's shadow floated about 30px below
its feet.

- **The shadow is at its feet.** FireRed holds a front picture some rows above
  its frame's foot, and the shadow stood under the frame's foot. The pen now
  carries the picture's seat (`frontPicSeat`, which the battle and the raid
  result use too) as `--drop`, and the shadow stands that many rows up.
- **A level reads "Lv 8"** on the card and on the tiles, as everywhere else
  since row 10. The Day-Care's own markup still wrote LV8.

| | Before | After |
| --- | --- | --- |
| 1280x800 | ![](1280x800-before.png) | ![](1280x800-after.png) |

800x600: ![](800x600-after.png)

The before is the cynic's own shot. The afters were made with
`node tools/playtest/menusAudit.mjs <test-mode build> <out> --window=<size> --only=day-care`.
That audit now reads the picture's lowest drawn row off its pixels and fails a
shadow more than 8px from it (FLOATING; 24px on the old build).
