# RESCUE's board goes up with your second POKéMON

RESCUE is where you choose which friend always gets home. Your partner always does. So with only a partner there
was nobody to choose, and a new player walked into a room whose one button was grey.

**Now there is no RESCUE until there is somebody to put on your cap.** No board on TEAM or BAG, and no name over
the glass at the end of the kit room, which only shows you yourself.

**Then you catch your second.** The next time you open TEAM or BAG the board drops on to its hooks, bounces and
sways, and its little house gives two hops, together with the one by whoever is safe already. It does that once.
From then on it is always there.

| One POKéMON: the kit room, before | After |
| --- | --- |
| ![](before-1280x720-kit-room.png) | ![](one-1280x720-kit-room.png) |

| What RESCUE was with one | TEAM with one, now |
| --- | --- |
| ![](before-1280x720.png) | ![](one-1280x720-team.png) |

The first look at TEAM with two:

![](drop.png)

| TEAM with two, from then on | 412x915, one | 412x915, two | 375x667, one | 375x667, two |
| --- | --- | --- | --- | --- |
| ![](two-1280x720-team.png) | ![](one-412x915-team.png) | ![](two-412x915-team.png) | ![](one-375x667-team.png) | ![](two-375x667-team.png) |

## How these were made

On GitHub's machines, with `tools/playtest/filmOnline.mjs` and `--before`:

```
node tools/playtest/rescue.mjs "$FILM_URL" "$FILM_OUT" "$FILM_NAME" --at=lone,second
```
