# A hunter a short walk off is close by

Played by touch on a phone held upright, mission 2: Oak's set said **A HUNTER, 10
steps away** over **Somebody is hunting you. Far off, south-east.**, with the hunter
on the screen just above the set. "Far off" was said of anybody past RUN!'s eight
steps, while everything else on the set calls twelve steps or fewer "just north of
you" (`WIRELESS_NEAR_STEPS`).

Now a hunter after you is said three ways, by how far you would walk to them:

| Steps | Oak says |
|---|---|
| 13 or more | Somebody is hunting you. Far off, east. |
| 9 to 12 | Somebody is hunting you. **Close by**, east. |
| 8 or fewer | Just east of you. RUN! |

| Before: 10 steps, far off | After: 10 steps, close by |
|---|---|
| ![Oak's set: A HUNTER, 10 steps away. Somebody is hunting you. Far off, east. The hunter stands on the screen above it.](before.png) | ![The same set: A HUNTER, 10 steps away. Somebody is hunting you. Close by, east.](after.png) |

## How they were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels`) of main at `ab58db9e8` and of this
branch, each driven by

```
node tools/playtest/oakWireless.mjs <build url> <out dir> --phone=portrait --hunter=10
```

which brings the hunters out, stands the nearest one ten steps' walk from the player
and after them, and photographs every key of the set (`t3-02-hunter.png` is the
hunter's). `--hunter=N` used to stand the hunter N tiles off in a straight line and
keep the gap of the route it had been walking: ten tiles east across a wall was a
fifteen-step walk, and fifteen tiles off still said RUN!. It now walks the N steps
out from the player and clears the old gap.
