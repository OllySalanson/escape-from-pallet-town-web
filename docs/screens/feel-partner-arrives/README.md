# Your partner leaps out of its ball at you

You say YES. The ball opens, the hall goes dark, and your partner bursts up out of it, as big as the screen will take, in turning rays of its own light. Then it drops to your side with a hop.

![CHARMANDER: before on the left, after on the right](partnerCharmander.gif)

![SQUIRTLE: before on the left, after on the right](partnerSquirtle.gif)

![BULBASAUR: before on the left, after on the right](partnerBulbasaur.gif)

Before, a ball the size of a button was tossed on the floor, and your partner was standing where it landed.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    WHO=charmander node tools/playtest/feel/clip.mjs <build> <out> --moment=partner   # and squirtle, and bulbasaur
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
