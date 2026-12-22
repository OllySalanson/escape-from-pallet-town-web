# When two of them happen at once

The moments where two or more of the game's half-second effects meet, played for real, at real speed.

## A hunter behind you in the last ten seconds

Your heart beats, the edges close in, the way out glows, and the last step out goes by slowly. Then you are on the bridge home.

![A hunter behind you in the last ten seconds](chasedOut.gif)

## A hard hit between two thrown balls

It breaks out, hits you hard, and the next ball goes straight after. Nothing is left over from one to the next.

![A hard hit between two thrown balls](ballAndBlow.gif)

## A rare find with a hunter closing in

The beam still stands out in the dark, and the heart holds its breath while the hunter talks. A level had just been won before it.

![A rare find with a hunter closing in](levelThenRare.gif)

## A run into tall grass and out again

Dust behind you on open ground, blades and bits of green in the tall grass, then dust again.

![A run into tall grass and out again](grassRun.gif)

## How these were made

A test-mode build of this change, filmed a step at a time so a slow machine makes the same film as a quick one:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=chasedOut,ballAndBlow,levelThenRare,grassRun
    node tools/playtest/feel/loop.mjs <out file> <out>/<moment>
