# You can see what is wrong with it

A Pokémon that is poisoned has bubbles coming off it. A burnt one has little flames, a frozen one glints, sparks jump over one that cannot move, Zs drift off one that is asleep, and birds go round the head of one that is confused. It plays with the line that says so, and a small sign of it comes back every couple of seconds while you choose.

![Each of the six, on a foe and on yours: before on the left, after on the right](ailments.gif)

![Put to sleep by a wild ODDISH: before on the left, after on the right](asleep.gif)

Before, there were three letters on its health plate and a line in the box. A Pokémon fast asleep stood there exactly like one that was fine.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=ailments,asleep
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
