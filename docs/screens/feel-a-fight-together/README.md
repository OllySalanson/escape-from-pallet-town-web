# When two of them happen at once

The moments where two or more of the game's half-second effects meet, played for real, at real speed.

## Poisoned, and nearly beaten

The bubbles climb and the bar beats. They are on different things, the Pokémon and its bar, so neither hides the other. The poison's sign comes round half as often as the beat.

![Poisoned, and nearly beaten](poorly.gif)

## How these were made

A test-mode build of this change, filmed a step at a time so a slow machine makes the same film as a quick one:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=poorly
    node tools/playtest/feel/loop.mjs <out file> <out>/<moment>
