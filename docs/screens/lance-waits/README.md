# LANCE has his back to his fight, and turns round for the last blow

He used to stand on the field for two seconds and slide off it. Now he stands behind his Pokémon with his back to you and his cape down, and the shadow of his dragon comes and goes over the grass. He turns round once, for the hit that beats him.

![Before on the left and this change on the right, the same fight. On the left EKANS is alone on the grass. On the right LANCE stands behind it with his back to you and his cape hanging, and the shadow of a dragon goes up the field to him after each hit, bigger each time, until it stays there with its wings beating and his cape flying. At the last hit it comes right down over the field, and he turns round and points at you](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720, the last hit | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915, at night | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**His back is to you, and he is not going to turn round for just anybody.** What there is instead is the shadow of his dragon, going over the grass to him. The better you do, the lower it is and the more of a wind his cape is in. When you have nearly done it, it stays.

![Six moments of LANCE's fight: his back to you and his cape hanging, a dragon's shadow on the grass, the same shadow with his cape lifting, a much bigger one right over the field, the dragon coming down as LANCE turns to face you, and LANCE alone, still pointing at you](moments.png)

**And at the last hit he turns round.** It is the only thing in the game that makes him.

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url> <out> --hunter=lance --level=5 --film [--device=phone|small]

`TZ=` in front of it names the hour, such as `TZ=Etc/GMT-3`. The dice are seeded, so both builds fight the same fight. The back of him and the shadow are drawn by `scripts/draw-lance-turned.mjs`.
