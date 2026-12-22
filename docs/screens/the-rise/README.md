# Lose, and you are lifted out

Olly, 22 Dec 2026, said yes to losing as the dive run backwards, with the bag left shining and the next jump
falling past it.

The same day a new player lost a raid on the game as it was and called it the best ten minutes: the gold
clock, the colour draining out, GET OUT, the card, BLUE, JOY, their own bag hanging in the view. So none of that
is touched, and nothing is added to the time it takes. This is only what you see in the wait that was already
there, between the last second and the card.

**When your bag is the one light left in the valley, you feel "I am going back for that", and tell a friend
"I could see it from the air".**

## Out of time: 1.4 seconds, as it always was

It faded to black. Now you are lifted out of the grey valley, and your bag is the last light in it as it goes
dark. GET OUT 0:00 stays up, and goes with the valley.

![Before on the left, after on the right](the-clock.gif)

| Before | After | And a moment later |
| --- | --- | --- |
| ![](clock-before-1280x720.png) | ![](clock-after-1280x720.png) | ![](clock-after-late-1280x720.png) |

## Beaten in a fight: 0.7 seconds, as it always was

It was a red flash over an empty field. The flash is still there.

![Before on the left, after on the right](a-fight.gif)

| Before | After | At night |
| --- | --- | --- |
| ![](fight-before-1280x720.png) | ![](fight-after-1280x720.png) | ![](night-1280x720.png) |

| 412x915, with a Potion and a Poké Ball safe in THE LOCKER | 375x667, out of time |
| --- | --- |
| ![](fight-after-412x915.png) | ![](clock-after-375x667.png) |

## The next jump

| The cloud opens looking at your bag, and you fall past it. The dive is as long as it was |
| --- |
| ![](next-1280x720.png) |

It is one bag all the way through: the one on the losing card, the one hanging in the view before you jump, and
the one lying in the grass when you get there.

## How they were made

On GitHub's machines, from the branch:

```
CAUSE=clock node tools/playtest/feel/clip.mjs <build> <out> --moment=loseRaid [--device=portrait|small] [--slow=6]
LEFT=-14,8 DIVES=0 node tools/playtest/feel/clip.mjs <build> <out> --moment=dive
```

Without `CAUSE` it is lost in a fight. `FOUND=0` is a raid that found nothing, `KEPT=things` has THE LOCKER full
of things, `HOUR` is `day`, `dusk` or `night`, and `LEFT` is how many tiles from the landing the bag lies.
