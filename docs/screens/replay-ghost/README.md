# Over the replay's last frame, the hall names nothing in its own pit

Home from the first raid, the pit plays it back in the portal, the round view
the hall dims to 94% around. Played to its end, its last frame stays in the
portal while Oak names the red line ("BLUE's red trail: ..."). On a phone, the
hall's own plate for the raid's way out, OUT BY WESTWARD ROAD, stood through the
dimming at the top of the screen while he said it: readable, outside the
portal, naming nothing anybody was looking at. The first session's critic found
it (round 2, item 10). Desktop was not touched by it only because the hall's pit
sits behind the portal there.

The hall stops naming the marks in its pit while the homecoming holds the view,
but the moment the replay ended with its last frame kept for Oak's line, it
started naming them again under the portal. Now the hall names nothing in its
own pit while any of the portal is on the screen. The portal names what is in
it, and the hall's way-in name already deferred to the portal
(`hallMarksTheWayIn`).

![Phone, Oak naming the red line over the replay's last frame: before, after](before-after-phone.png)

The top of the same two frames, brightened five times so the 6% the dimming
leaves can be read. Before (top), the plate; after (below), only the hall's own
floor under the dimming, as everywhere else round the portal:

![The top of both frames, five times brighter: before above, after below](before-after-corner.png)

## What changed

- `BaseScene.settleAim`: the arena is told the player is looking over the rim
  (`ArenaView.atTheRail`, which only decides whether a mark in the pit is
  named) only while no portal is showing.
- `pitReplay.test.ts`: with Oak's box up over the kept frame and the portal
  showing, the hall is told no; with the portal gone, or never made, yes. It
  fails without the change.

## How it was made

`?testmode=pixels` builds: before is `main` at d2dfda248, after is this branch
on it. `tools/playtest/firstRaid.mjs --shots --catch --home --phone=iphone` on a
cleared save, each build. The pictures are the first frame of the homecoming
where Oak speaks over the replay. The two raids went differently (BLUE caught up
in one, not the other), so Oak's words differ; the moment is the same.
