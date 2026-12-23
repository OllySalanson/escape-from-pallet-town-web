# The starter's picture window, across the top

Since 23 Dec 2026 the window is gone: whoever is in the ball stands on the rail over it (`docs/screens/pick-your-partner/`).

Walking up to a Poké Ball on the rail shows what is in it, in FireRed's picture
window (`showmonpic`). The window and the question box under it should frame the
rail between them, the way FireRed frames Oak's table.

## 1280x720 (before left, after right; looking at the ball, then asked)

![Before and after at 1280x720: facing CHARMANDER's ball, then asked Is CHARMANDER your choice?](before-after-1280x720.png)

## A phone, 390x844 (before, after, before asked, after asked)

![Before and after on a phone: the same two moments](before-after-phone.png)

Before, the window stood in the top-left corner with its words under the picture,
a tall white card at the far edge of the screen from the ball being looked at.
Its column was too narrow for the note, which broke mid-phrase: "The quickest:
often / hits first".

After, it is one short window across the top, as wide as the dialogue box along
the foot and centred over it, so the two line up edge to edge with the rail and
the ball between them. The picture stands beside its words, which are level
with the picture's middle, and every starter's note fits on one line. The words
are unchanged.

## What changed

- `ui/StarterPreview.ts` takes its seat from the hall: the dialogue box's width
  and its margin as the distance from the top. It is centred on the stage, and
  `BaseScene.layoutForStage` centres it again when the stage is resized, as it
  does the dialogue box.
- `tools/playtest/starterBalls.mjs` now also checks, for each starter at both
  stage sizes, that the window stands clear of its ball, and that its left and
  right edges are the question box's.

## How it was made

`?testmode=pixels` builds of `main` at 19d5c4499 (before) and this branch
(after). `tools/playtest/firstRaid.mjs --shots` on a cleared save, frames
`03-at-the-ball` and `04-asked`, once with `--window=1280x720` and once with
`--phone=iphone`. `tools/playtest/starterBalls.mjs` passes on the branch at
both its window sizes. Its new checks read the window's seat, which `main`
does not have.
