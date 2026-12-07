# THE BOLTHOLE's chimney goes on smoking once the house is yours

While THE BOLTHOLE is under the portal's cloud, its chimney smokes up through
it: someone has lit a fire (`CLOUD_TEASES`). Mission 2 brings the key home, the
cloud lifts off the house, OAK says "In you go - it's yours!", and the player is
left at their own front door for the first free minutes of the game. And at that
moment the smoke stopped. The fire the cloud showed went out as the house was
handed over, so the first free view was a still house on a still lawn beside a
still cloud: the critic's item 9, "free play starts flat".

Now the chimney goes on smoking once the house is out of the cloud, with the
same puff the cloud's tease sends up, from the same chimney. It is the one
chimney in the harbour that smokes, and it is the player's.

![1280x720, the first free view at the house door: before, after](before-after-1280x720.png)

![Phone, the same moment: before, after](before-after-phone.png)

The after, at the game's own speed (five frames a second, 200ms apart):

![The Bolthole's chimney smoking over the open door](after-smoking.gif)

## What changed

- `base/chimneySmoke.ts`, new: the one puff of smoke (its six-pixel texture,
  `puffAt` for its rise, lean and fade, `puffDrift` for its lean), `hearthLit`
  (the Bolthole's bank has lifted), and `ChimneySmoke`, a chimney sending up a
  puff every 700ms.
- `base/harbourCloudView.ts`: the cloud's smoke teases use that puff rather
  than their own copy of it, so the smoke through the cloud and the smoke from
  the lit hearth are one thing.
- `base/harbourCloud.ts`: `BOLTHOLE_CHIMNEY`, the chimney's top, named once
  for both.
- `scenes/BaseScene.ts`: the yard lights the hearth on arrival and the moment
  the Bolthole's bank opens (`lightTheHearth`), and moves it with the boats, so
  a player who has asked for reduced motion sees no smoke from it, as they see
  none through the cloud.
- `base/chimneySmoke.test.ts`: a puff rises from the chimney itself, leaning
  downwind in whole pixels, and fades over its last third; and the house never
  goes cold, because for every count of banks lifted exactly one of the cloud's
  tease and the lit hearth is smoking.
- `docs/agents/harbour.md`: the chimney, in THE BOLTHOLE's note.

## How it was made

`?testmode=pixels` builds of `main` at d2dfda248 (before) and of this branch
(after). A probe copy of `tools/playtest/oaksTour.mjs --mission=2` plays the
second homecoming on a cleared save to its last frame, `their-own-again`, at
1280x720 and with `--phone=iphone`; the after's loop is twelve shots 200ms of
game time apart once OAK has gone to his lab, cropped to the house.
