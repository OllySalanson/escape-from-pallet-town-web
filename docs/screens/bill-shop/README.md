# BILL'S shop is his counter

Olly, 22 Dec 2026: "at his counter, the goods stood on it, BILL lifts up the one you point at, it drops into your
green bag." Until that day his list opened a wooden page of cards under FOR MONEY and FOR PARTS, with a second
card on the right and a small picture of his room under it.

**What you see.** You are stood at his counter. What he has is on it with the price on the edge, your own green
bag is open in the middle, and BILL is behind it. Point at anything and he lifts it up over his head for you to
look at.

**What you do.** BUY, and he holds it out over your bag. PAY, and he lets go. He is holding out another before you
have asked, so three POTIONS are four presses. Something he wants parts for has no price on it: the parts lie
against the counter as you point at it, and HAND OVER is the press. Nothing is ever spent on one press.

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| Held out | In the bag |
| --- | --- |
| ![](after-1280x720-held-out.png) | ![](after-1280x720-in-the-bag.png) |

| For parts | |
| --- | --- |
| ![](after-1280x720-a-trade.png) | |

| The first time you go in, before | After |
| --- | --- |
| ![](before-1280x720-first.png) | ![](after-1280x720-first.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

Everything to press on a phone is 44 pixels or more each way. He sells what he sold, to the same people, at the same
prices, and he says nothing in it.

## How they were made

`tools/playtest/billShop.mjs` against a test-mode build, filmed on GitHub's machines
(`tools/playtest/filmOnline.mjs`): `--at=first` is a save home from its first raid, `--at=full` one with everything he
has out, `--at=short` one that cannot pay. It plays the shop as it photographs it, with keys on the laptop and a
finger alone on the phones, and stops the film if anything is spent on one press or goes anywhere but the bag.
