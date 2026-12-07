# One cloud over the pit, torn onto the vale

When a newcomer first looks over the rail, they should see a world down there:
fields, a lane and a lake through holes in a sea of cloud, with Mill Square
lit where they are going. When GREYSTONE VALE IS OPEN, the cloud should
visibly tear wider.

## The first look

![Before and after at the rail and looking down, at the same hour: grey murk becomes the harbour's cloud with the vale showing through its tears](before-after-first-look.png)

![The rail, before above and after below, at full size](before-after-rail-close.png)

Before, everything a raid was held out of lay under a grey wash. The first
look down was flat mud, with one bright square for Mill Square. After, it is
one cloud, the harbour's own, in its own shadow over what the portal holds and
lit where a raid can go. It tears in a few gaps, and through them the vale's
own ground shows in shade: green fields, lanes, a lake.

## GREYSTONE VALE IS OPEN

![Before and after, the mission-2 homecoming: home, the roll starting, rolling, nearly off](before-after-vale-open.png)

Before, the grey wash rolled back to reveal more cloud of another colour, with
navy holes in it, so nothing seemed to open. After, the cloud's shadow lifts
and its tears widen from Mill Square outward, onto the vale's fields, lanes and
water.

## What changed

- `arenaPit.ts` `paintPitFloor` takes the portal's held cloud and the vale's
  whole ground (`dropIn.ts` `groundPicture`). Open-but-unwalked ground is
  torn wide (`OPEN_TEAR`). Held ground is the same cloud lit as if torn at
  `HELD_LIT_FROM` (its own shadow, the same inks a step down) and torn only
  at `HELD_TEAR`, closing over `HELD_TEAR_RAMP` floor pixels in from the held
  edge.
- `harbourCloudPaint.ts` `tornCloudInk` is the harbour cloud's pixel with its
  tearing and its gap shade as arguments. `seaCloudInk` calls it with the
  harbour's own numbers, so the harbour draws the same pixels as before.
- The grey wash over the pit (`underHeldCloud`) is gone. The telescope's sealed
  quarters keep their heavier cloud (`sealedQuarters.ts`), because that is the
  telescope's look and was out of scope.
- Walked ground, the roll's timing, the ways in and the rail are unchanged.

## How it was made

`?testmode=pixels` builds of `main` at 7ed2eb13d (before) and of this branch
(after), served with `python3 -m http.server`, shot within the same ten
minutes so the hall's light is the same hour. The first look is
`tools/playtest/firstRaid.mjs --window=1280x720 --shots` (frames
`11-at-the-rail` and `12-looking-down`). The homecoming is
`tools/playtest/keyRaid.mjs` (frames 11 to 14), whose checks on the roll, the
sign and the ways in pass on both builds. Storage was cleared before each
run. `npx vite-node tools/base/renderArena.mts -- out.png --missions=0
--survey=none` now draws the same floor without a browser.
