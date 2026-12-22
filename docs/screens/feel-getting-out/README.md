# Getting out

Your last step onto the ride home goes by in slow motion for half a second, hunter and all. Then full speed comes back with the flash, and the Raid Arena's crowd cheers. If it was close, they roar.

![The last step: before on the left, after on the right](gettingOut.gif)

Before, the raid was over in the same frame that step ended.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=gettingOut
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
