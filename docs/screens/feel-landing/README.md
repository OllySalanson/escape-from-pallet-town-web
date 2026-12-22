# A landing you feel land

You drop out of the pit, and the whole view goes down with you and comes back
up. Then your partner lands a beat later and kicks up a little dust of its own.

![The same landing at real speed: before on the left, after on the right](before-after.gif)

Before, the picture rattled a few pixels in every direction, the same rattle
whichever way something was hit. Now it goes down, because that is where you
were going, a little past its place on the way back, and stops. The ring of
dust, the crouch and the partner's bounce were already there and are as they
were.

It takes no time: it is over in 260ms, inside the 320ms the landing already
held for. It moves only the view, in whole game pixels. A player who asks for
reduced motion never sees a landing, so there is nothing to hold still.

On a phone held upright, 412x915:

![Five moments of the same landing on a phone](phone.png)

## The three weights it was tried at

A picture every 30ms from the last moment in the air. Top row: today.
Then a drop of 4, 7 and 11 game pixels.

![Four rows of ten pictures: today, soft, middle and heavy](three-weights.png)

At 4 it could be missed. At 11 the player sinks away from the middle of the
screen and the ground seems to give. 7 is the one kept.

## How these were made

A test-mode build of each, filmed a step at a time so a slow machine makes the
same film as a quick one:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=landing
    node tools/playtest/feel/loop.mjs <out file> <before>/landing <after>/landing --from=300 --to=1290 --crop=640:480:320:120
