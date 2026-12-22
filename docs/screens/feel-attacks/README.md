# Attacks that look like what they are

EMBER throws flames. BUBBLE blows bubbles that pop. VINE WHIP cracks a vine. The three partners' first moves and the first wild Pokémon's each have their own look, and other moves of the same type borrow it.

![EMBER: before on the left, after on the right](ember.gif)

![BUBBLE: before on the left, after on the right](bubble.gif)

![VINE WHIP: before on the left, after on the right](vineWhip.gif)

Before, every move in the game was the same lean and the same white blink, and only its name said which it was.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=ember,bubble,vineWhip
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
