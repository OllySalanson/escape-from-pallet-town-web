# Your partner gets the zoomies the first time you walk into your own house

It trotted to its cushion, as it does on any day. The first time, it tears round the rug as fast as it can go, round your legs if you are in the way, and takes a flying leap onto its bed. It does it once.

![Every visit after, on the left, as it was; the first visit, on the right](zoomies.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of this change, filmed a step at a time so a slow machine makes the same film as a quick one, at real speed. The left is the second visit, when it trots to bed as it did every time before this change.

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=zoomies --window=1280x720 [--set=window.__again=1]
    node tools/playtest/feel/loop.mjs <out file> <the second visit>/zoomies <the first>/zoomies

`--device=portrait` is the phone, and `--set=window.__stands=1` stops on the first step in.
