# The world answers, and no box comes up

The game-feel pass, 22 Dec 2026. Olly: "when you click on something, there's a little rumble and
stuff like that"; and before it, "show with animation, not text" (25 Nov 2026). Three moments in a
raid stopped the game for a box of words. Each is now something you see happen, with nothing to
press. A shake or a thump takes about a third of a second, a guard is on you in 0.7 seconds, and the
price of a getaway is gone in about a second, while you are already walking.

The clips play at the speed the game does, once each, then round again.

## You get away from a hunter

It read four boxes: you broke away, what they shouted, how long they had lost you, what it cost.
Now FLEE goes straight back to the map. The price drops off the clock in red as the digits run down,
and whoever was after you looks about under a "?" for as long as they have lost you.

| Before: four boxes | After |
| --- | --- |
| ![](laptop-getaway-before-1280x720.png) | ![](laptop-getaway-after-1280x720.png) |

![The clock as the price comes off it](laptop-getaway-clock.png)

## One minute left

It read a box of Oak's with every rule of the ENRAGE in it, while the minute ran. Now the clock
turns yellow and thumps twice, and the compass goes round and lands on the way out. A thump cannot
say that 0:00 is no ride home, so the first time ever, three words stand beside the clock for four
seconds.

On a save's first two raids, 2:30 long, the ride home waits at anchor until the mission's thing is
found or half a minute is left. The clock still turns yellow at a minute, but it thumps, and the
compass goes round, as the ride comes in: before that there is no way out to go round to.

| Before | After |
| --- | --- |
| ![](laptop-minute-before-1280x720.png) | ![](laptop-minute-after-1280x720.png) |

![The clock thumps and the needle goes round](laptop-minute-clock.png)

## A guard comes for you

It cried, then read out that it was guarding the thing it was sitting on. The fight names it, holding
LOOK says what it has, and beating it says what it gave up, so the box told nobody anything new.
Now it jumps up under its "!", stamps twice, comes at you, and the fight begins.

| Before | After |
| --- | --- |
| ![](laptop-guard-before-1280x720.png) | ![](laptop-guard-after-1280x720.png) |

![The GASTLY on the Sailors' Rest stamps and comes](laptop-guard-close.png)

## On a phone (412x915)

| | Before | After |
| --- | --- | --- |
| Got away | ![](phone-getaway-before.png) | ![](phone-getaway-after.png) |
| One minute | ![](phone-minute-before.png) | ![](phone-minute-after.png) |

## With reduced motion on

Nothing falls, thumps or stamps. The digits turn red and change at once, the price stands under the
corner, and the "?", the "!" and the three words are all still there.

![](laptop-getaway-still-1280x720.png)

## How they were made

`tools/playtest/worldAnswers.mjs` stages each on a test-mode build and films it a frame at a time:

```
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <dir>
node tools/playtest/worldAnswers.mjs <url of it> <out dir> [--phone] [--before] [--still]
```
