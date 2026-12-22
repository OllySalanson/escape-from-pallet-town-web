# The dive

Olly, 22 Dec 2026, of the view over your shoulder at the pit's edge: "it makes the game really pop and
feel really cool. What other things can we do to make the game feel really cool like that and pop."

You jumped, you went through the cloud, and then the screen cut to a map. Now it never cuts. The cloud
tears open high over the valley, and there it all is under your feet: the wood, the river, the roofs of
MILLBROOK. You and your partner fall the whole way down, and the land lies flat under you as you land.

**When the cloud tears open and the whole valley is under you, you feel your stomach go, and tell a friend
"it never cuts, you fall all the way in".**

![Before on the left, after on the right](the-dive.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

## Wherever, and whenever

| By night | At dusk, THE STEPPING STONES, the cloud still over what is next door |
| --- | --- |
| ![](night-1280x720.png) | ![](dusk-1280x720.png) |

It is the raid's own map, stood up: its own trees, roofs, people and light, and the cloud still over
whatever you have not earned. It ends as that very map to the pixel, so there is nothing to see change.

## The first time, and the hundredth

The first three are the whole fall. After that you break out of the cloud lower down, and it takes exactly
as long as landing always did. The ring still closes on your tile, and one press as it shuts still sticks
the landing. Any key ends the fall early. The raid's clock starts when you land, as it always did.

| Your very first jump, with Oak waiting to talk |
| --- |
| ![](first-1280x720.png) |

## How they were made

On GitHub's machines, from the branch:

```
DIVES=0 node tools/playtest/feel/clip.mjs <build> <out> --moment=dive [--device=portrait|small] [--slow=6]
node tools/playtest/feel/loop.mjs docs/screens/the-dive/the-dive <before>/dive <after>/dive
```

`RAIDS=0` is a very first jump, `DIVES=3` a save that has had its long ones, `HOUR` is `day`, `dusk` or
`night`, `LANDING` which light to jump into, and `--slow=6` plays it on a machine six times slower and
prints what each frame cost.
