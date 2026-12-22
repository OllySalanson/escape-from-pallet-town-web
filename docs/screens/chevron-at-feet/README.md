# The chevron stands at a keeper's feet, never on their face

**When** Oak walks the player on to the next keeper at a cloud's edge, **the player sees** who is waiting and what they want, with the gold chevron on the ground in front of them, **and walks up to stand there**.

## The problem

The yard's gold chevron stands over the tile the player is to stand on, as it stands over a door. A keeper who faces their cloud with their back to the player has that tile at their feet, so the chevron stood on the tile behind it: on the keeper's head. Home from mission 3 on a second session, Oak takes the parcel at his lab and walks the player on to BROCK at the workshop's cloud. All the way there, the chevron hid Brock's face, between his crate bubble and his body. The same happens with every keeper who faces up from their shore: BROCK, BILL, the Boutique's keeper and the Library's (`SHORES` in `src/game/base/bankMissions.ts`).

## The change

`chevronTowards` (`src/game/base/wayMark.ts`) is given the people standing still, head to feet, and never stands on one. Over a spot with somebody right behind it, it stands on the spot itself, the whole of its bob below their feet, still pointing down. `BaseScene` hands it the keeper waiting at the cloud's edge. Over a door, beside a keeper, or with nobody behind the spot, nothing moves.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-close.png) | ![](after-close.png) |
| Walking on to BROCK after the parcel: the chevron covers his head. | The same moment: BROCK and his crate in full, the chevron on the tile at his feet. |

## How it was made

1280x720, test-mode pixel builds of main at 522cd432c (before) and of this branch (after), played with `tools/playtest/ai-player/act` from a save at the end of a first session: missions 1 and 2 done, Oak's parcel in hand, the partner's HP topped up so the PIDGEY could be caught without a faint. Rim, jump, the PIDGEY caught, OAK'S PARCEL found, out by MOOR GATE, home, the parcel handed to Oak at his lab. Then the walk on to BROCK, a tile at a time, a picture at each tile; these are the third, with the player at 12,37. The close-ups are the same frames cropped round BROCK and enlarged three times with nearest-neighbour scaling.
