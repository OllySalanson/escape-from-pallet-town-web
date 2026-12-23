# Your name, over your own front door

Until 22 Dec 2026 the game asked YOUR NAME? as the first raid came home: a brown form with a line to type in, five lines
of small words and two small buttons, over JOY getting her bag back and a heart over your partner's head.

**What you see.** OAK gives you the key to THE BOLTHOLE. "Well? Let's see your house open!" The key turns, and the view
goes in close on the board over the door, and it is bare. You type, and each letter drops on to it with a knock while the
others shuffle along to make room, and your partner hops. Press OK, and a light runs along your name. "In you go - it's
yours!"

**What you do.** Type, and OK. A letter taken back falls off into the flowers. A name somebody else has makes the board
shake its head and go red. LATER is one press, and it is only ever asked once: after that the bare board, the door under
it and the sign by the gate are there any day you like.

| Before, coming home from the first raid | After, at your own front door |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

![SAM goes up, a letter at a time](sam.gif)

| Somebody else is ASH | It is yours, and the yard again |
| --- | --- |
| ![](after-1280x720-taken.png) | ![](after-1280x720-yard.png) |

From dusk the board has a lamp on it, the windows' own light, so a name goes up on it as clearly at night.

![](after-1280x720-night.png)

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

A tap anywhere on the picture brings up a phone's own keyboard, and the board and both buttons stay above it. The grey
block here stands in for that keyboard, which a browser with no phone round it does not have.

| 412x915 | 375x667 | On its side |
| --- | --- | --- |
| ![](after-412x915-keys.png) | ![](after-375x667-keys.png) | ![](after-915x360-keys.png) |

Nobody loses anything by it. Until somebody chooses, their game, their save and what other players see are as they were.
Somebody with a name finds it on their house and is never asked. A game from before there was a board, past the key and
with no name, is asked the first time it walks up to its own door.

## How they were made

`tools/playtest/namePlate.mjs` against a test-mode build, filmed on GitHub's machines with
`tools/playtest/filmOnline.mjs`: `--window=1280x720` (and `--hour=21`), `--device=portrait`, `--device=small` and `--device=landscape`, and
`--film` for the film, which steps the game 40ms to a picture. `--before` photographs the form on `main`. OAK's own
handover is `oaksTour.mjs --mission=2 --name=SAM`. ASH is taken here by a stand-in: none of it reaches the live game.
OK stands three pixels nearer the middle of its button than it does in these.
