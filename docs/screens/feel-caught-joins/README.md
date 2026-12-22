# The one you catch joins your side

The ball hops over to your side and opens, and the one you caught is standing beside your partner. They both jump for joy.

![PIDGEY is caught: before on the left, after on the right](caughtJoins.gif)

Before, you looked at a shut ball on an empty field while the game asked you for a nickname.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=caughtJoins
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
