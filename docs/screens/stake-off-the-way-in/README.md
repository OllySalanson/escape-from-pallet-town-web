# The first raid's ₽75 lies off the way in

A new save's first raid lays its stake, ₽75, a few steps past JOY's MEDICINE
BAG (`layStakePastTheThing`): once the bag is lifted, the compass swings to the
ride, and just the other way the money glints. One more, or the ride?

"Past" was measured from the landing. But the first raid sends the player to
the square's PIDGEY first, and only then to the bag, so on one first raid in
twenty the ₽75 lay on the road from the PIDGEY to the bag. The first-hour
real-speed pass (9 Dec 2026) walked to the bag, heard "You found ₽75!" a step
before "You found the MEDICINE BAG!", and the moment was never a choice.

Now no seat that adds fewer than `PAST_THE_THING_DETOUR` (4) steps to a walk in
to the bag, from the landing or from either of the square's PIDGEY, is taken
while any other is in sight.

| Before | After |
|---|---|
| ![The ₽75 glints where the road down from the PIDGEY turns onto the path to the bag](before-on-the-road-in.png) | ![The ₽75 lies below the path among the trees, off the road in](after-a-step-aside.png) |

Both are the same raid, seed 7, at the moment the bag is lifted. Before, the
stake stands at the corner where the road down from the PIDGEY meets the path
to the bag, so a newcomer walking in crosses it. After, it lies a step aside.

## How these were made

Test-mode builds (`VITE_EPTW_TEST_MODE=1 npx vite build --base=/`) of main and
of the fix, served by `vite preview`, each played by
`tools/playtest/firstRaid.mjs "<url>?testmode=pixels" <dir> --catch --shots --seed=7`.
`--seed` deals the first raid that seed. `src/game/run/guidedMission.test.ts`
holds the rule over 40 fresh saves and the hard seeds.
