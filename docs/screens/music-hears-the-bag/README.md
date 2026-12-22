# The raid's tune hears you pick up the bag

The music is still switched off. This is what it will do the day it is switched on.

You lift what you came for, and the tune stops dead. There is nothing for as long as the thing is over your head (3.7 seconds here, its box read), and never for less than a second. Then it comes back lower, with somebody's feet in it.

![How loud the tune is as the bag is picked up, before and now](the-bag.png)

Each bar is a tenth of a second of the tune on its own, from the same first raid. Gold is the way home, and the middle of the sound is nearly an octave lower there: 351 Hz, from 674. Hear it with the raid's own sounds: [before](the-bag-before.mp4), [now](the-bag-now.mp4).

## What changes in it

| | Before | Now |
|---|---|---|
| As it is picked up | Dips under the sound of it | Stops in six hundredths of a second |
| Held up | The walking tune | Nothing at all |
| On the way out | The walking tune | The flute and the glints are gone, most of the harp with them, and the cello walks |
| Somebody after you | Feet, once they are near | Feet from the first bar, and louder the nearer they are |

The feet are there because somebody really is coming. Get away, and they go.

It asks the raid what is so and never what was said, so it holds for every mission and in a room as well as out of doors.

## How this was made

    node tools/playtest/firstRaid.mjs "<test-mode build>?films" <dir> --window=1280x720 --catch --film --seed=7
    node tools/music/soundtrack.mjs <dir>/soundtrack.json <out> --styles=B,off --gain=7

The tune on its own is the one less the other. "Before" is played by the tune as it was, from a checkout of that day. It has been measured and not judged: whether it is right is for an ear.
