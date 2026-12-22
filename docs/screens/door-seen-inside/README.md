# You are there when you walk in

Go in at a house door on a raid and you stand on the mat inside. You were missing: the room came up with your partner in it and no you, until you took a step.

![In at a house door on a raid: before on the left, after on the right](door.gif)

It came in with the opening doors (#1975), and it is live now. The little step up into the doorway was still going when the room came up, and its last frame drew you back out in the street.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=door
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
