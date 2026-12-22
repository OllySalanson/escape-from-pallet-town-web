# Sat on the end of the pier

Olly, 22 Dec 2026, of the view over your shoulder at the pit's edge: "it makes the game really pop and
feel really cool. What other things can we do to make the game feel really cool like that and pop."

Walk off the end of the ferry pier and you sit down on it instead. Your team hops down along the edge
beside you, and there is the sea, at the hour it really is where you are. The sun goes down into it. By
night the moon is up, and now and then a star falls. Nobody says it is there. It gives you nothing. You
can sit for as long as you like.

**When you sit down with your team and there is nothing to do, you feel you live here, and tell a friend
"go and stand on the end of the pier for a minute, I won't say why".**

![Before on the left, after on the right](the-dock.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

| By day | By night |
| --- | --- |
| ![](day-1280x720.png) | ![](night-1280x720.png) |

Up to three of your team sit with you. Keep walking at the end of the planks, or stand there for a couple of
seconds with nothing pressed, and you sit. Any key or a tap gets you up. SPACE there still fishes, as
it always has.

## How they were made

On GitHub's machines, from the branch:

```
SKY=dusk TEAM=pidgey,rattata,oddish node tools/playtest/feel/clip.mjs <build> <out> --moment=dock [--device=portrait|small] [--slow=6]
node tools/playtest/feel/loop.mjs docs/screens/the-dock/the-dock <before>/dock <after>/dock
```

`SKY` is `day`, `dusk` or `night`, `TEAM` is who else sits, `WAITS=1` is standing there until they sit of
their own accord, and `--slow=6` plays it on a machine six times slower and prints what each frame cost.
