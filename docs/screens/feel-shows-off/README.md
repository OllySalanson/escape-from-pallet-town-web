# It shows you the move it has just learned

"CHARMANDER learned EMBER!" And it throws its very first flames at the patch of grass the beaten one has left, and hops, pleased with itself.

![Before on the left, after on the right](shows-off.gif)

![On a small phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=showsOff
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`WHO=Squirtle` is its first bubbles, and `WHO=Bulbasaur LEVEL=9` its first VINE WHIP.
