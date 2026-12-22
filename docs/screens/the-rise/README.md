# Lose, and you are lifted out

Olly, 22 Dec 2026, said yes to losing as the dive run backwards: the bag left as a gold spark, and the next
jump falling past that same spark.

Losing was a flash and then a brown card. Now you are lifted up off the ground where you fell, with your partner
and everything THE LOCKER kept. The view climbs after you, up over the roofs. What you had found stays where it
fell, shining, and gets smaller and smaller till the cloud shuts round it. The card stands in that very picture.

The next time you jump, the cloud opens on that light, and you fall past it. So you know which way to go.

**When your bag is the one light left in the valley, you feel "I am going back for that", and tell a friend
"I could see it from the air".**

![Before on the left, after on the right](the-rise.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667, out of time |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

## The card, in the place you left

| Before | After |
| --- | --- |
| ![](card-before-1280x720.png) | ![](card-after-1280x720.png) |

TRY AGAIN is on it from the start. It says BACK TO THE ARENA only when nobody you have is fit to go.

| Somebody at base is fit to go, 375x667 |
| --- |
| ![](card-after-375x667.png) |

## Out of time

| The valley is already grey. It goes black, and the spark is the last colour and the last light in it |
| --- |
| ![](clock-1280x720.png) |

## The next jump

| The cloud opens on what you left |
| --- |
| ![](next-1280x720.png) |

## The first time, and the hundredth

The first two are the whole of it, 2.4 seconds. After that it is 1.25, and so it is when there was nothing to
leave behind. Any key or a tap ends it.

## How they were made

On GitHub's machines, from the branch:

```
node tools/playtest/feel/clip.mjs <build> <out> --moment=loseRaid [--device=portrait|small] [--slow=6]
LEFT=6,-22 DIVES=3 node tools/playtest/feel/clip.mjs <build> <out> --moment=dive
```

`CAUSE=clock` runs out of time instead, `RISES=2` is a save that has had its long ones, `FOUND=0` a raid that
found nothing, `HOUR` is `day`, `dusk` or `night`, and `LEFT` is how many tiles from the landing the bag lies.
