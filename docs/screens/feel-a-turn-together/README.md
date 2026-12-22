# When two of them happen at once

The moments where two or more of the game's half-second effects meet, played for real, at real speed.

## Nearly beaten, then healed

The bar is beating red as you choose HEAL. It fills, the glints climb, and the beat stops the moment there is enough health left.

![Nearly beaten, then healed](healed.gif)

## How these were made

A test-mode build of this change, filmed a step at a time so a slow machine makes the same film as a quick one:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=healed
    node tools/playtest/feel/loop.mjs <out file> <out>/<moment>
