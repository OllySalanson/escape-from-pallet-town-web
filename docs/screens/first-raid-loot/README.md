# A new save's first raid: the loot Millbrook was drawn with

The captain's first look as a new player (7 Dec 2026): Millbrook strewn with
potions, cable coils, lamps and balls, three to a screen. It looked like a glitch.

Under the portal's cloud (#1199) a new save's raid walks Millbrook alone, but the
loot roll still drew from all 173 of Greystone Vale's pieces and re-seated each
on whatever ground was open: 85 to 155 pieces on Millbrook, 63 to 94 of them
within 25 tiles of the landing. Now a piece whose own spot the raid cannot walk
to is not in the pool, so Millbrook lays 4 to 7 of its own 7, plus a rare prize
when its odds come up.

| | Before | After |
|---|---|---|
| The landing, the first frame the raid is the player's | ![before](before-landing.png) | ![after](after-landing.png) |
| On the way, after the catch | ![before](before-on-the-way.png) | ![after](after-on-the-way.png) |

The second row is two different raids (the route and the hunter differ), shown
for how the ground reads on the way, not as the same frame.

Made with `tools/playtest/firstRaid.mjs <url> <out> --shots --catch` against a
`VITE_EPTW_TEST_MODE=pixels` build served by `vite preview`: before on `main` at
79a6a3fcc, after on this branch. Every run is a new game from the title.
