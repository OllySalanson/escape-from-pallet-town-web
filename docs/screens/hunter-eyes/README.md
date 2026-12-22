# Through the hunter's eyes

Olly, 22 Dec 2026, of the view over your shoulder at the pit's edge: "it makes the game really pop and
feel really cool. What other things can we do to make the game feel really cool like that and pop."

A hunter sees you. For two seconds you are standing behind *them*, looking across the square at somebody
small with a CHARMANDER, and that somebody is you. The edges go dark, a heart beats, and the "!" goes up
over your head. Then you are back in your own shoes with every bit of your head start.

**When you see yourself from behind the one who is coming for you, you feel your heart go, and tell a
friend "it shows you what they see".**

![Before on the left, after on the right](hunter-eyes.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

| You, before they are sure | By night |
| --- | --- |
| ![](turning-1280x720.png) | ![](night-1280x720.png) |

Once a raid, for the first hunter who sees you, and only when there is nothing between you. It is just
under two seconds the first three times and just over one after that. Any key or a tap ends it and still
does what that key does, so a hand already running keeps running.

## How they were made

On GitHub's machines, from the branch:

```
LOOKS=0 node tools/playtest/feel/clip.mjs <build> <out> --moment=hunterEyes [--device=portrait|small] [--slow=6]
node tools/playtest/feel/loop.mjs docs/screens/hunter-eyes/hunter-eyes <before>/hunterEyes <after>/hunterEyes
```

`LOOKS=3` is a save that has had its long ones, `HOUR` is `day`, `dusk` or `night`, `AT` and `FROM` are
where the player and the hunter stand, and `--slow=6` plays it on a machine six times slower and prints
what each frame cost.
