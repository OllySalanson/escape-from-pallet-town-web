# 0:00, and BLUE

Caught before the clock runs out, BLUE says "Stay past 0:00 and meet SQUIRTLE!" He came, and you hardly saw
it: a small yellow head by the bridge, while the raid went on round you (the first ten minutes watched as one
film, 22 Dec 2026).

**At 0:00 you feel "oh no, he meant it".**

![Before on the left, after on the right](zero.gif)

The last of the colour closes in on you and your partner and goes. Half a second of nothing: no music, nobody
moving. Then BLUE, in his own big shot, with SQUIRTLE at his side.

![](after-1280x720.png)

![375x667](after-375x667.png)

![412x915](after-412x915.png)

The raid waits for all of it. The fifteen seconds after 0:00 are 15 thousandths of a second shorter for it, and
any key moves the shot on.

| | Before | After |
| --- | --- | --- |
| The raid stands still for the colour to go | not at all | 1.35 s |
| BLUE's own shot | only if you had never seen it, and never past 0:00 | every raid he has promised in |

On a later raid he still starts out of sight, so nothing stops, and his shot plays as he comes into view:

![A later raid](later-1280x720.png)

## How they were made

`node tools/playtest/feel/clip.mjs <build> <out dir> --moment=timesUpBlue` with `MS=6900`, and with `LATER=1` for
the later raid: a raid with one and a half seconds left on its clock, BLUE's word given in it, and the player
standing still. Stepped 30 ms a picture, which is its real speed.
