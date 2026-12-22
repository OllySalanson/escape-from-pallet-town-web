# TEAM PLANET goes over

Olly, 22 Dec 2026, of the view over your shoulder at the pit's edge: "it makes the game really pop and
feel really cool. What other things can we do to make the game feel really cool like that and pop."

You are walking along minding your own business, and a shadow slides up the road and over you. You look
up. It is the ship that took your town, bigger than the sky, and the things they took are still riding
round on its ring. Then it is gone over the trees.

**When the shadow comes over you and you look up, you feel very small and a bit angry, and tell a friend
"they flew right over me, and I could see my own town's things on it".**

![Before on the left, after on the right](ship-over.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

| The shadow comes first | At dusk |
| --- | --- |
| ![](shadow-1280x720.png) | ![](dusk-1280x720.png) |

## What it does to win the town back

Every place that comes home snaps a chunk off its ring, for good. So each time it comes over there is less
of it, and once PIKACHU is home it never comes again.

| With nine places home, by night |
| --- |
| ![](night-1280x720.png) |

About one raid in five, never your first two, and never while a hunter is after you or the clock is
nearly out. It is three seconds the first three times and two after that, it costs no raid time, and any key
or a tap ends it.

## How they were made

On GitHub's machines, from the branch:

```
SHIPS=0 node tools/playtest/feel/clip.mjs <build> <out> --moment=shipOver [--device=portrait|small] [--slow=6]
node tools/playtest/feel/loop.mjs docs/screens/ship-over/ship-over <before>/shipOver <after>/shipOver
```

`SHIPS=3` is a save that has had its long ones, `PIECES` is how many places have come home, `HOUR` is `day`,
`dusk` or `night`, and `--slow=6` plays it on a machine six times slower and prints what each frame cost.
