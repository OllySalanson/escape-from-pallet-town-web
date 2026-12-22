# Crates, berries and gates answer where they stand

The game-feel pass, 22 Dec 2026. Olly: "when you click on something, there's a little rumble and
stuff like that"; and before it, "show with animation, not text" (25 Nov 2026). Four things on the
raid's map answered a press with a box of words over the thing itself. Each now does something you
can see, with nothing to press. The shakes, hops and lids take about a third of a second. The picture
of what a lock wants stays up for 0.9 seconds and the corner's few words for 1.8, and you can walk
off at any moment.

The clips play at the speed the game does, once each, then round again.

## A crate opens

The panel used to be there the moment you stepped on. Now the crate hops, its lid comes up, it lands
open in a little dust, and the panel follows. The search is on from the first frame, so it costs no
clock, and a press brings the panel at once.

![The crate at the Village Pump opens](laptop-crate-clip.png)

| Before | After |
| --- | --- |
| ![](laptop-crate-before-1280x720.png) | ![](laptop-crate-after-1280x720.png) |

## A locked crate, with no Lockpick and with one

Two boxes said it was locked and what would open it. Now it rattles, a Lockpick shakes no over it,
and the corner says who has them. With one in the pack, the pick goes in, turns and snaps, and the
lid comes up. You step onto a crate to try it, so you turn round to it, and while it answers it is
drawn in front of you rather than under your feet.

![No Lockpick](laptop-lock-clip.png) ![With one](laptop-picked-clip.png)

| Before | After |
| --- | --- |
| ![](laptop-lock-before-1280x720.png) | ![](laptop-lock-after-1280x720.png) |

## A gate or a door that needs a card

Three boxes. Now it clanks, the card it wants shakes no over it, and the corner says it is
somewhere on this map. With the card, the card nods, and the way is open.

![No Card Key](laptop-gate-clip.png) ![With it](laptop-gate-open-clip.png)

| Before | After |
| --- | --- |
| ![](laptop-gate-before-1280x720.png) | ![](laptop-gate-after-1280x720.png) |

## A berry is picked

Two boxes. Now the tree shakes, a few leaves come down, and the berry flies off it into the pack.
With no room for it, the berry shakes no over the tree and the pack shakes its head.

![The berry flies into the pack](laptop-berry-clip.png)

| Before | After |
| --- | --- |
| ![](laptop-berry-before-1280x720.png) | ![](laptop-berry-after-1280x720.png) |

## On a phone (412x915)

| | Before | After |
| --- | --- | --- |
| A locked crate | ![](phone-lock-before.png) | ![](phone-lock-after.png) |
| A berry | ![](phone-berry-before.png) | ![](phone-berry-after.png) |

## With reduced motion on

Nothing shakes, hops or flies. The lid is up at once, the picture of what a lock wants stands over
it, and the words in the corner are the same.

![](laptop-lock-still-1280x720.png)

## How they were made

`tools/playtest/worldAnswers.mjs` stages each on a test-mode build and films it a frame at a time:

```
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <dir>
node tools/playtest/worldAnswers.mjs <url of it> <out dir> --only=berry,crate,lock,door,gate [--phone] [--before] [--still]
```
