# A ride home walked to too early shakes no

On a save's first two raids every ride home waits until you have the mission's thing. Walk onto one too early and a box used to come up over the game:

> OAK: Not yet! Catch the PIDGEY first!
>
> OAK: No ride without the BOLTHOLE KEY!

Now the ride answers for itself. It rolls up in front of you, shakes no and rolls off again, and a picture of what comes first shakes no over your head. The corner names it: `THE PIDGEY FIRST`, or `BOLTHOLE KEY FIRST`. There is no box, and nothing to press away.

The bike used to be out of sight as well. While it waits it is faint on its tile, under your feet, and at WESTWARD ROAD under the mission's cloud too. That is the only ride the check could walk to on either of those raids.

The compass already points to that thing, so there is nothing else to say.

## Before and after

| Before | After |
|---|---|
| ![laptop, before](laptop-before.png) | ![laptop, after](laptop-after.png) |
| ![phone, before](phone-before.png) | ![phone, after](phone-after.png) |

| The key, on raid 2 | The PIDGEY, on raid 1 |
|---|---|
| ![](clip-key.png) | ![](clip-pidgey.png) |

It replaces the words in `docs/screens/ride-catch-first/`.

## How it was made

```
node tools/playtest/worldAnswers.mjs <pixels test-mode build url> <out dir> --only=ride [--phone] [--before]
```

It walks onto the nearest ride a player can reach, on both raids. It fails if a box comes up, if the raid ends, if the ride cannot be seen while it says no, or if the corner names the wrong thing.
