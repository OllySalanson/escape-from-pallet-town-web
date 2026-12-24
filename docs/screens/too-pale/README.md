# Words and marks too pale to read are dark again

**When a raid is lost, the player feels** in one look what they kept, what is gone and what is still lying where they fell.

The screens stand on a wood floor, and on the floor the page's own ink is white, its green pale green and its gold pale gold, so words read well on the wood. Written on a coloured tag instead, the same names are pale on pale, and nobody had to touch a thing for it to happen. Three to one is the least the accessibility guidelines ask of big letters and of a mark that means something.

| | Was | Is |
|---|---|---|
| The tick on what a lost raid kept, on its green tile | 1.4 to 1 | 16.6 to 1, on a dark corner |
| The cross on what is gone, on its red tile | 2.5 to 1 | 3.8 to 1, on a dark corner |
| "+2" and "+6" more, on their tiles | 1.4 to 1.8 to 1, and slanted | dark and upright |
| The cross on the lost pack | 1.9 to 1 | 3.8 to 1, on a dark plate |
| Every price in the Boutique, on its gold tag | 1.6 to 1 | 10.7 to 1 |

The tick and the cross matter most: the green tile and the red one are nearly one colour to some players, and the mark is then all there is to say kept or gone.

FEEDBACK's foot was mended on the way. Its keys had lost their keycaps when it became a letter (#2175), and are drawn as they are on every other screen.

| | Before | After |
|---|---|---|
| 1280x720, a raid lost to ONIX | ![](before-lost-1280x720.png) | ![](after-lost-1280x720.png) |
| 375x667, the same raid | ![](before-lost-small-phone.png) | ![](after-lost-small-phone.png) |
| 1280x720, the Boutique | ![](before-boutique-1280x720.png) | ![](after-boutique-1280x720.png) |
| 1280x720, FEEDBACK | ![](before-feedback-1280x720.png) | ![](after-feedback-1280x720.png) |

Taken by `tools/playtest/lossFrames.mjs`, `boutique.mjs` and `menusAudit.mjs` on `VITE_EPTW_TEST_MODE=pixels` builds, through `tools/playtest/filmOnline.mjs --before`. All three, and `resultMoment.mjs`, now fail on a word or a mark under three to one against the flat colour it stands on (`tools/playtest/paleWords.mjs`). It read 30 screens at 1280x720 and 29 at 375x667, four lost raids at five window sizes and nine raids won, and names nothing in any of them now. It says nothing about words over a picture or a canvas.
