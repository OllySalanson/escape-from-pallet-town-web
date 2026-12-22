# BILL gives you his EEVEE

He tosses its ball down and it comes out at his feet, hops and looks up at him. "Look after my EEVEE!" It turns round and looks at you. Then it jumps, and you have it, held up over your head in the light with its legs going.

![Before on the left, after on the right](new-friend.gif)

![On a small phone, 375x667](phone.png)

The light behind any present given at the edge of the cloud was hidden under the cloud. It is in front of it now. This is the takings the SHOPKEEPER gives you, in mission 7:

![Before on the left, after on the right](light.gif)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    MISSION=6 node tools/playtest/feel/clip.mjs <build> <out> --moment=missionHome
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>

`MISSION=5`, `7` and `10` are the others who thank you at home.
