# The result screen's right pane: KEPT SAFE on a loss, names whole at the fold

The 10 Dec playtest's fault 6, two parts:

- **A lost raid's pane said AT STAKE.** Beside GONE FOR GOOD it listed the
  partner and THE LOCKER under AT STAKE, a stake already lost. It is headed
  KEPT SAFE on a lost raid now, and AT STAKE only on a raid that got out.
  `lost-before.png` and `lost-after.png`.
- **The note read "4 Poké" above MORE.** The pane folds at MORE, and the
  verdict's line broke inside "Poké Balls", so the last line in sight ended on
  half a name. The verdict now keeps each thing it names whole on a line
  (`keepNamesWhole`, which the defeat line-up's captions already use), so the
  fold falls between things: "have lost 3 Potions," and then MORE.
  `escaped-before.png` and `escaped-after.png`.

Made at 1280x800 in the machine's headless Chromium against the dev server at
`?testmode=pixels`, with `shots.mjs.txt` (copy it into `tools/playtest/` as a `.mjs` to run it): `tools/playtest/resultShots.mjs` with
its reports swapped for the playtest's two (the lost raid of `d20-result4.png`
and the walk out of `n-c3-report.png`, its verdict lengthened until the line
broke inside "Poké Balls" at this window). The befores are main at a5fc68bed's
`ExtractionScene.ts`.
