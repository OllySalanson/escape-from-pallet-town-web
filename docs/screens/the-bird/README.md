# The bird comes home

Olly, 22 Dec 2026, of the view over your shoulder at the pit's edge: "it makes the game really pop and
feel really cool. What other things can we do to make the game feel really cool like that and pop."

You climb into the crater on EMBER ISLE and it is empty. Then something goes over you. The sky goes
dark, you turn round, and MOLTRES comes down out of it in its own light and lands in front of you.

**When the sky goes dark and it lands right in front of you, you feel you should not be here, and tell a
friend "the crater was empty, and then it wasn't".**

![Before on the left, after on the right](the-bird.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

| ARTICUNO, on the ice at FROSTREEF, with snow coming off it | MOLTRES by night |
| --- | --- |
| ![](ice-1280x720.png) | ![](night-1280x720.png) |

Its perch is empty until you are near enough to see it, and it comes the first time in a raid you are.
After that it is where it always was, and the fight and the one throw are just as they were. It is three
seconds the first three times and two after that, it costs no raid time, and any key or a tap ends it with
the bird landed. ZAPDOS sleeps under a roof, so there is no sky for it to come down out of.

## How they were made

On GitHub's machines, from the branch:

```
BIRD=moltres node tools/playtest/feel/clip.mjs <build> <out> --moment=legendLands [--device=portrait|small] [--slow=6]
node tools/playtest/feel/loop.mjs docs/screens/the-bird/the-bird <before>/legendLands <after>/legendLands
```

`BIRD` is `moltres` or `articuno`, `BIRDS=3` is a save that has had its long ones, `HOUR` is `day`, `dusk` or
`night`, and `--slow=6` plays it on a machine six times slower and prints what each frame cost.
