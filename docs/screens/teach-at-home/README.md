# A disc read at home plays its moment, and the chest says nothing after

Read in a raid's pack, a disc plays a moment: the Pokémon, the move tried once at a post, and "CHARMANDER learned AERIAL ACE!". Read at home in YOUR THINGS, it played nothing. The line went on the hand card under the cursor, and with the TM used up the cursor was on the next thing in the chest, so "CHARMANDER learned AERIAL ACE!" stood under a GREAT BALL and its picture.

Now home plays the raid pack's moment (`teachMomentBody`, its Carry on saying "Back to your things."). Any key after the first 300ms ends it, or it ends itself after two seconds. The chest then says nothing more, as it already does after a stone's evolution moment (`ThingsScene.settle`).

| Before | After |
|---|---|
| ![](before.png) | ![](after-moment.png) |
| | ![](after-list.png) |

TM40 AERIAL ACE is read to the partner Charmander from YOUR THINGS in the yard, as `tools/playtest/yourThings.mjs` plays it, at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before: the chest straight after TEACH) and of this change (after: the moment, then the chest once a key has ended it). The driver now checks the moment is shown and that the card says nothing after it. The moment's own words, and the ANY KEY SKIPS note in its header, are what main had when this was built; #1707 and #1679, both open, trim them.
