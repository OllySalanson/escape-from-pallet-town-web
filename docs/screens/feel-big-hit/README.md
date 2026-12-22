# A big hit that feels big

A big hit now lands. The whole picture stops dead for a blink, with the attacker at full stretch and the target solid white. Then the screen shakes, the target is knocked back, and its health drains.

![A big hit: before on the left, after on the right](bigHit.gif)

Before, every hit looked the same. A critical and a scratch had the same little shake, and only a line of text a press later said which was which.

On a phone held upright, 412x915:

![Five moments of the same hit on a phone](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=bigHit
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
