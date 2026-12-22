# SORE LOSER RUFUS has a tantrum

He lost the final and ran off with the CHAMPION BELT. Beaten, he says his last words to your face, the belt leaves his hands, and he stamps off to one side and throws himself on the ground. Every few seconds he stops to see whether you are still watching.

![Before on the left, after on the right](tantrum.gif)

![On a phone, 375x667](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=soreLoser
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`AWAY=3` is a fight he walked up to you for: he stays beside you, and not back where he stood.
