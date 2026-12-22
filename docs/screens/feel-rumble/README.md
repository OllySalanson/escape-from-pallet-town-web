# A buzz in the hand

On an Android phone the game buzzes with what happens to you. A buzz cannot be shown in a picture, so these are its switch in SETTINGS.

![SETTINGS on a phone, three times: no RUMBLE row, RUMBLE on, RUMBLE off](rumble.png)

Left: a phone whose browser cannot buzz, which is every iPhone, and how SETTINGS looked before this. Middle and right: a phone that can, with RUMBLE on and off. All at 412x915, the touch pad under them cut off.

![SETTINGS on a small phone](small-phone.png)

The smallest window, 375x667.

## How these were made

A test-mode build, driven on a phone-sized page whose `navigator.vibrate` writes down what it was asked for. The same run prints what each moment buzzed:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=rumble --device=portrait
