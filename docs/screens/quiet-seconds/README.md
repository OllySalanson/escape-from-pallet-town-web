# The quiet seconds

The first ten minutes were watched as one film (22 Dec 2026). The big moments are good, and they landed on
top of each other: six good things in about six seconds after the MEDICINE BAG, each wiping out the one
before.

**After something big, you are left alone for a moment.**

## You hold the bag

![Before on the left, after on the right](bag.gif)

Before: the bag, OAK, the bike, a hunter and two people talking, all at once. After: one second with the bag
over your head and nothing new on the screen. Then OAK, then a few steps when you think you are safe. Then
BLUE, and the street goes quiet.

| | Before | After |
| --- | --- | --- |
| From the last box shutting to the hunter | the same step, 0.1 s | four steps, 1.4 to 2.1 s |
| The bag held with nothing new | not at all | 1.0 s |

![375x667](after-375x667.png)

![412x915](after-412x915.png)

## You land, and you can look

![Before on the left, after on the right](landing.gif)

A second and a half before OAK speaks. Take a step and he rings at once. The clock stands still for both.

## How they were made

`tools/playtest/quietSeconds.mjs`, once for each screen, run by `filmOnline.mjs --plain --before`: the game as it
ships, at its real speed, with the time of every new thing on the screen in the log.
