# The compass goes where OAK has just said

A new player of twelve, on a phone (22 Dec 2026), was sent two ways at once, twice:

1. They ran past the PIDGEY and found JOY's MEDICINE BAG. OAK said "The bike's coming to WESTWARD ROAD!" with the compass back on the PIDGEY, the other way, until a minute was left.
2. They went down with the bag in the pack. The next raid sent them past it, to the PIDGEY.

A save that has never caught anything is asked for its first catch on every raid until it makes one, and the compass went there before anything else. Now the catch comes first only until OAK sends the player somewhere else (`WorldScene.catchComesNext`): to the ride he has just called, home with a mission's thing in the pack, or to YOUR THINGS where they fell. His landing word, his word after a fight, his wireless and a ride that shakes no ask the same question, so none of them can name a different next thing. The PIDGEY still fights if it is walked up to, and the catch is offered again next raid.

| OAK calls the bike | Before | After |
|---|---|---|
| A small phone, 375x667 | ![](ride-small-before.png) | ![](ride-small-after.png) |
| A laptop, 1280x720 | ![](ride-laptop-before.png) | ![](ride-laptop-after.png) |

| The raid after one lost with the bag | Before | After |
|---|---|---|
| A laptop, 1280x720 | ![](things-laptop-before.png) | ![](things-laptop-after.png) |
| A phone, 412x915, a moment later | | ![](things-portrait-after.png) |

Every pair is the same raid of a new save at the same moment. `tools/playtest/lostHaul.mjs` plays it - past the PIDGEY to the bag, down with it, and into the next raid - and fails if the compass is anywhere but where OAK has just said. Filmed on GitHub's machine with `tools/playtest/filmOnline.mjs`, before the compass's needle became a plain arrow (`docs/screens/compass-arrow/`).
