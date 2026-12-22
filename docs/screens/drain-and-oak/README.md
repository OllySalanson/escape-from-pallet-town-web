# Nothing left bright, and OAK waits his turn

When the last ten seconds drain the colour out of the world, only the clock and the compass keep theirs. A bright piece of the map used to be left behind them.

![The last seconds: before on the left, after on the right](drain.gif)

![On a phone, 412x915: before on the left, after on the right](phone.png)

A hunter comes, and has the screen to themselves. OAK calls when the red has gone.

![A hunter, then OAK: before on the left, after on the right](oakWaits.gif)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    LEFT=2500 LASTS=5400 node tools/playtest/feel/clip.mjs <build> <out> --moment=lastSeconds
    node tools/playtest/feel/clip.mjs <build> <out> --moment=hunterThenOak --device=portrait
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
