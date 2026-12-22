# What a hit took

When a hit lands, the health it took turns white on the bar. It hangs there for a blink, then runs out. A heal does the same the other way: what is coming shows in pale green, and the bar fills up to it.

![A hit on you: before on the left, after on the right](hurt.gif)

![A heal: before on the left, after on the right](heal.gif)

Before, the bar slid down at one speed, so a huge hit and a scratch looked the same until it stopped. A heal from your pack did not move at all: the bar was just longer.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=hurt,heal
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
