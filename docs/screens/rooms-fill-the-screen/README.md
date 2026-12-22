# A small room fills the screen

Go into a cottage, a shop or a shed and the room fills the screen, instead of being a small square in a lot of black. It is drawn exactly twice as big, so every pixel is as sharp as it was. The words, the clock and the boxes keep their size. It works on a raid and in the harbour, on a phone and on a laptop.

![THE MILL on a raid: before on the left, after on the right](room.gif)

![The POKéMON CENTER in the harbour: before on the left, after on the right](harbourDoor.gif)

Before, THE MILL took up a quarter of a laptop's screen, and an eighth of a tall phone's.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=room,harbourDoor
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
