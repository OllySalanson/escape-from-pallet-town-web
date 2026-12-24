# MEOWTH goes by with your key as the POLICEMAN tells you

"TEAM PLANET's MEOWTH robbed your house!" was said in the fog to four people who did not move. Now MEOWTH comes out of the cloud as he says it, with your key held up on its tail. It goes by behind you all, skids to a stop, turns round, waves the key and laughs. Then he says where it is off to, and it is off, up the red runner to the pit.

![Before on the left, after on the right](key.gif)

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=meowthHasYourKey --window=1280x720
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`--device=portrait` is the phone, and `--set=window.__hurry=1` presses OK all the way through his words.
