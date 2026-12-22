# A present is seen to change hands

What somebody gives you comes across to you, and you hold it up over your head in a burst of gold while its line is read. JOY's present goes to your partner, who hops for it. What you hand over goes across to them. And in a raid, you hold up what the mission sent you for as you find it.

![JOY's bag, found in the valley: before on the left, after on the right](foundIt.gif)

![JOY's present, for the partner to hold: before on the left, after on the right](joysPresent.gif)

![OAK's parcel for five POKé BALLS: before on the left, after on the right](favourPaid.gif)

Before, there was a line of words and a jingle. Nothing left anybody's hands.

![On a phone, 412x915](phone.png)

## How these were made

A test-mode build of `main` and one of this change, each filmed a step at a time so a slow machine makes the same film as a quick one, at real speed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=foundIt,joysPresent,favourPaid
    node tools/playtest/feel/loop.mjs <out file> <before>/<moment> <after>/<moment>
