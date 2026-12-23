# VENUS throws MEOWTH's ball, and you have got MEOWTH

On the night of the BOLTHOLE KEY you fight TEAM PLANET's own MEOWTH, and there is nothing to stop you catching it. Two missions later they stand in your way at BROCK'S CRATE, and VENUS sent out that same MEOWTH as if nothing had happened.

Now the ball is empty. She looks at it. Yours hops out beside you and looks at her. They leg it.

![VENUS throws a ball, it opens on nothing, MEOWTH comes out beside the player instead, and the pair of them run](whole.gif)

| | Before: a fight with the MEOWTH in your pack | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**Left at home, or fainted**, there is nobody to hop out, so PLUTO owns up.

![An open ball on the path and PLUTO saying sorry, it moved out](moved-out.png)

**The night itself** used to end on "The MEOWTH's gone!" whether it had run off or was in your ball.

| Before | After |
| --- | --- |
| ![](night-before.png) | ![](night-after.png) |

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetEmptyBall.mjs <build url> <out> [--window=1280x720 | --phone=portrait|small]
    node tools/playtest/planetEmptyBall.mjs <build url> <out> --night

`--cat=leads` has MEOWTH walking behind you already, `--cat=home` leaves it at home, and `--way=speak|walk-on` meets the pair the other two ways: you talk to them, or you take the crate from behind their backs. At real speed it is `tools/playtest/feel/clip.mjs <build> <out> --moment=emptyBall --live`.
