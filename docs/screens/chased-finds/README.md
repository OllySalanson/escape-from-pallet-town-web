# Nothing walked over stops a player who is being chased

**When** the player runs for the ride with a hunter behind them and crosses something on the road, **the player feels** they grabbed it on the run, **and tells a friend** "I scooped up thirty quid with LORELEI right behind me and still made the bike".

## The problem (round 3 of the first-session critic)

An ordinary find walked over already goes in as a chip in the corner (`FIND_CHIP_MS`), and the walk goes on. A prize or a hidden find still raised a box, and a box stops the player while the hunter keeps coming. Both of round 3's raids were caught on the shortest way to the ride: raid 1 at "You found a TM28 DIG!" and mission 2 at "You found ₽30!", eleven steps from the bike. Nobody chose to stop. The find lay on the road, and the box decided the chase.

## The change

While a hunter is after the player (`WorldScene.isHunted`: its "!", its run, or the enrage), a prize or a hidden find walked over goes in as a chip too. The stake, an errand's thing, a secret, a full pack and a pack that moved things round to fit still raise a box.

| Before | After |
|---|---|
| ![](before-the-prize.png) | ![](after-the-prize.png) |
| "You found ₽30!" with LORELEI (red hair, right) 10 steps behind. She catches the player while it is read, and it is a fight. | "+ ₽30" in the corner, and the walk goes on. Out by WESTWARD ROAD with no fight. |

## How it was made

Raids roll their loot at random, so a probe made the round 3 moment on purpose: `tools/playtest/keyRaid.mjs`, with a ₽30 prize laid on WESTWARD ROAD at 100,158 once LORELEI was after the player. The before side was this branch's build with the one-line change taken out, which is main's rule. Both ran on test-mode builds on f32d24e06 and reached the prize with LORELEI 10 steps behind. Before: a box, a fight, and out at 4:09 left. After: a chip, no fight, and out at 4:08 left.
