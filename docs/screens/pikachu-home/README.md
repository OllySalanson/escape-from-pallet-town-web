# PIKACHU comes home onto your head

PIKACHU is the first thing anybody sees TEAM PLANET take: up a beam of light, out of a little girl's arms, before you have pressed a key. Fourteen missions later you hand over her SUN HAT, the last of the town comes back, and so does he.

He used to be in it for about a second, very small, in a film any tap ended. OAK then told you about it.

Now he lands on you. His girl runs in wearing the hat you have just brought home, and he jumps across to her. Not a word is said.

![PIKACHU falls out of the sky onto the player's head, his girl runs in wearing the sun hat, and he jumps to hers](whole.gif)

| | Before: the two of them, very small, in the film | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**Then everything goes up over the harbour**, with the two of them stood beside you. They run off to play as OAK's box closes.

| Before | After |
| --- | --- |
| ![](cheer-before.png) | ![](cheer-after.png) |

## How these were made

A test-mode build of `main` and one of this change, stepped a frame at a time:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/feel/clip.mjs <build> <out> --moment=pikachuHome [--device=portrait|small] [--reduced] [--set=window.__hurry=1]

`__hurry` is somebody pressing OK all the way through it, who still sees him land.
