# Oak names the TOLL KEEPER as the game names a person

Mission 2's landing: Oak said **I've had a word with the Toll Keeper. The
road's open!** That line had two problems:

- **Mixed case.** The Toll Keeper was the one person in Oak's lines named in mixed case, where the game writes people in capitals (the POLICEMAN, JOY, the DAY-CARE MAN).
- **No context.** It named a man a newcomer never met: he stands only on the road east, and mission 1's compass never goes there. It also named no road (the missions tester, on a phone non-gamer run).

Now **The cloud's off BRIDGE ROAD. The TOLL KEEPER's waving you through!** This is `bolthole-key`'s `landing` in `src/game/hub/errands.ts`. Bridge Road is the way in from Millbrook to THE CROSSING. Mission 1 home lifts the cloud off it, and the Toll Keeper stands at its edge.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are `landed` from `tools/playtest/keyRaid.mjs <url> <dir>` on
`VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change
(after). The driver now reads a box once it has typed out - it read "You found
the BOLTHOLE KEY" short of its "!" and failed on `main` - and knows Oak's ride
call as #1347 words it ("... on its way to WESTWARD ROAD. Head west!"); on the
after build every one of its checks passes.
