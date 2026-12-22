# Doors that open

Walk up to a house and its door opens for you. A wooden door goes up into its frame, and glass doors part in the middle. You step into the dark, and when you come out again the door shuts behind you.

![Into a house on a raid: before on the left, after on the right](door.gif)

![The POKéMON CENTER in the harbour: before on the left, after on the right](harbourDoor.gif)

Before, every door in the game stayed shut. You walked at the wood and the screen went black.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=door,harbourDoor
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
