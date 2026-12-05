# Mission 2: THE BOLTHOLE KEY

The feeling: *a newcomer's second raid has a thief to catch. Oak opens the
road, the compass leads to a MEOWTH sat on what it stole, and the key comes out
of its pile with something from the house beside it. The player tells a friend
"a Meowth nicked my house key and I had to go and beat it up for it, and it had
my flowers too".*

## Landing

| Before (`main`) | After |
|---|---|
| ![](before-landed.png) | ![](after-landed.png) |

Before: the second raid is an ordinary one. It lands on the job's briefing
(caught a moment before "home!" finishes typing) and the compass goes to the
job. After: it lands on Oak's word, "I've had a word with the Toll Keeper. The
road's open!", then "That MEOWTH keeps a hoard over in THE CROSSING. Follow the
compass!", and the compass goes to the key.

## The key

| Before (`main`) | After |
|---|---|
| ![](before-the-key-lying.png) | ![](after-the-hoard.png) |

Before: the key lies on the stones of BRIDGE END, a prize anywhere in THE
CROSSING, with nothing to say why it is there. After: it is in MEOWTH'S HOARD,
in the withy cutter's clearing on the west bank, and the MEOWTH sits on it. Its
reach is shaded, and its caption says `MEOWTH Lv 3 HAS THE BOLTHOLE KEY`. The
step into its reach brings it on.

## The hoard

![](after-the-hoard-searched.png)

Beaten, it gives up the hoard. The key comes to light first, then what else the
MEOWTH took from the house (one piece, or two one raid in two), then the
hoard's own ball and berry.

![](after-the-key-found.png)

Taking the key calls the ride home, as Joy's bag does on mission 1.

![](after-the-rest-of-the-hoard.png)

Once the box is read, the hoard opens again on what is left.

## How these were made

The after pictures come from a test-mode build of this change
(`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served with
`vite preview` and played by

    node tools/playtest/keyRaid.mjs <url>?testmode=pixels <out>

The driver deploys a save with Joy's bag home and the key in hand. It plays
the raid to the result screen and fails on any step. The before pictures come
from the same deploy on a build of `main`, with the player stood beside where
that raid laid the key.
