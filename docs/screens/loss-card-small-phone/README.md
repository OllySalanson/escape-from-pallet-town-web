# YOU WENT DOWN stands whole on a small phone

**When a raid is lost on a small phone, the player feels** the sting of it in big letters first, and then sees what beat them.

On a phone 375 pixels wide the losing card has 229 pixels of height. The headline had shrunk to the small letter and still stood cut in half under the title bar, 4 pixels over the top of the card, while forty pixels lay empty over the little BULBASAUR and the chest.

Now the empty rows go first. If that is not enough, the headline comes down off the top and stands beside whatever beat you, as big as it is everywhere else. Only then does anything get smaller.

| 375x667 | Before | After |
|---|---|---|
| A first raid | ![](before-small-phone.png) | ![](after-small-phone.png) |
| A full party, a full pack, and ONIX | ![](before-full-small-phone.png) | ![](after-full-small-phone.png) |

A laptop and a tall phone have the height already, and come out the same pixel for pixel, before and after:

| 1280x720 | 412x915 |
|---|---|
| ![](laptop.png) | ![](phone.png) |

Taken by `tools/playtest/lossFrames.mjs` on the reports `tools/playtest/lossReports.ts` writes, on `VITE_EPTW_TEST_MODE=pixels` builds, with `--phone=small`, `--phone=portrait` and `--window=1280x720`. It prints the room over the headline.
