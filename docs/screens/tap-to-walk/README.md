# A finger on open ground walks there

The launch morning, 11 Dec 2026. A first-time phone player's first move was to tap where she wanted
to go, and nothing moved: a tap on a person or a thing walked up to it, but a tap on the ground did
nothing at all (MISSING 8 on the launch page). Olly: "Yeah we want to be able to tap the map on
phone."

Now a finger on any open spot walks the player there, the shortest way round walls, in a raid, in
THE HARBOUR's yard, every room and THE RAID ARENA's hall. A white ring drops onto the tile and
breathes there while the walk is on, and pops when the player arrives. A spot nobody can get to gets
a small red cross that shakes and fades, and the `denied` blip. The d-pad still wins: a press calls
the walk off where it is. A mouse click on the ground does nothing, so clicking into the window
never sets anybody off.

Every picture below is the same fresh save, the same tap and the same moment, on `main` (before)
and on this branch (after). The dashed yellow circle is where the finger touched; the game draws
everything else.

## On an upright phone (Pixel 7 size, 412x915)

| A raid, before: nothing | After: the ring lands, the player sets off | After: arrived, the ring popped |
| --- | --- | --- |
| ![](phone-raid-before.png) | ![](phone-raid-after-ring.png) | ![](phone-raid-after-arrived.png) |

| A spot nobody can get to: the red cross | The d-pad pressed mid-walk: the walk is off, the ring gone |
| --- | --- |
| ![](phone-raid-after-refused.png) | ![](phone-raid-after-pad-wins.png) |

| THE HARBOUR's yard, before | After | THE RAID ARENA's hall, before | After |
| --- | --- | --- | --- |
| ![](phone-yard-before.png) | ![](phone-yard-after-ring.png) | ![](phone-hall-before.png) | ![](phone-hall-after-ring.png) |

## On a desktop touchscreen (1280x720)

| Before | After: the ring | After: a spot nobody can get to |
| --- | --- | --- |
| ![](desktop-raid-before-1280x720.png) | ![](desktop-raid-after-ring-1280x720.png) | ![](desktop-raid-after-refused-1280x720.png) |

| The ring, close up | The cross, close up (on the pump's basin) |
| --- | --- |
| ![](closeup-ring.png) | ![](closeup-cross.png) |

## How they were made

Plain production builds (no test mode, real speed), one of this branch and one of `origin/main`,
each built with `npx vite build --outDir <dir>/escape-from-pallet-town-web` and served by
`python3 -m http.server`, then played with:

```sh
node tools/playtest/tapToWalk.mjs http://localhost:<port>/escape-from-pallet-town-web/ <out> --device=portrait --port=<cdp port>
node tools/playtest/tapToWalk.mjs http://localhost:<port>/escape-from-pallet-town-web/ <out> --device=desktop-touch --port=<cdp port>
```

The driver starts a new game by finger, takes BULBASAUR, and in the yard, the hall and a first raid
taps a spot reached round something, a spot nobody can get to, and the pad mid-walk, with real CDP
touches. It checks where the player ended up and what the marker says, and on the desktop window that
a mouse click on the ground walks nobody. `results-phone.json` and `results-desktop-touch.json` are
its answers on this branch: 18 of 18 and 19 of 19. On `main` the same runs fail every walk, ring and
cross check (8 and 9 failures). The two close-ups are the desktop pictures cropped and blown up six
times, nearest neighbour.
