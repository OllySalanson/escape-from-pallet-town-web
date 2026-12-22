# Each far place has air of its own

It snows on FROSTREEF. Ash comes down on EMBER ISLE and sparks go up. Petals blow over THE LOST GARDEN, mist and small blue lights lie round THE MOOR CHAPEL, and lightning goes over STORMCROWN. The first time a save ever gets to one, its name is made out of what is in the air there.

![FROSTREEF: before on the left, after on the right](frostreef.gif)

![EMBER ISLE: before on the left, after on the right](ember-isle.gif)

![THE LOST GARDEN, THE MOOR CHAPEL, STORMCROWN and EMBER ISLE](the-others.png)

![On a phone, 412x915: FROSTREEF, and THE MOOR CHAPEL at night](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    PLACE=frostreef node tools/playtest/feel/clip.mjs <build> <out> --moment=farPlace
    node tools/playtest/feel/loop.mjs <out file> <before>/farPlace <after>/farPlace

`PLACE` is `frostreef`, `ember-isle`, `lost-garden`, `moor-chapel` or `stormcrown`; `SEEN=1` is a save that has been there before, and `HOUR=night` is a night raid.
