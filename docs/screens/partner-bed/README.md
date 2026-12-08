# The partner claims the BALL CUSHION

Mission 2 hands the player THE BOLTHOLE, and the POLICEMAN's BALL CUSHION, found
on the step as the key turns, is stood out on the front room's floor beside the
table. Then the first step into the house was silent: the partner came through
the door at the player's heel and stood there, and nothing in the room moved.
It was the flattest moment of the first free minutes (the critic's item 9, "free
play starts flat"). The captain picked this fix for it: the cushion is the
partner's bed.

Now, on the first step in, the partner trots ahead to the cushion, round the
table and never through the player, turns round on it once, and settles with a
hop, its happy chirp and its happy bubble. It rests there while the player walks
about the room, and glances about and hops now and then while they stand still,
as it does at heel. When the player steps onto the door mat, or onto or beside
the stairs, it gets up and trots back to their heel, and goes out of the door
with them. No words.

The clip: in through the door, up the room, back down to the mat and out, a
frame every 50ms of game time (main on the left, this branch on the right):

![Before and after: the first step into THE BOLTHOLE, the partner at heel, then claiming its cushion](before-after-clip.gif)

The same moment, a still at 1200x768 (cropped to the game): before, after.

![Before: the partner at heel below the player. After: the partner on its cushion with its happy bubble](before-after-settled.png)

It stands three pixels up on the cushion, so the cushion's rim shows under its
feet and it is sitting on its bed. Stood at the cushion's foot, as the partner
stands on any tile, it covered the whole cushion except a grey edge round it
(the first take, left; this branch, right; nine times the game's size):

![On the cushion: the first take at the cushion's foot, and three pixels up](on-the-cushion-zoom.png)

## What changed

- `base/partnerBed.ts`, new and pure:
  - `partnerBed` finds the bed: a BALL CUSHION on the floor, never one stood on a desk.
  - `pathToBed` and `pathToHeel` give the trot's tiles, round the furniture and never through the player.
  - `byTheWayOut` is the door mat, the stairs and the tiles beside them.
  - `settleFacing` turns it once round, left, up, right and down.
  - `cushionLift` is the three pixels, stepped up and down a whole pixel at a time as it climbs on and off.
- `base/partnerFigure.ts`: the partner trots on its own clock (`TROT_STEP_MS`, 120ms a tile), with its own walk poses:
  - `goToBed` turns it round and settles it.
  - `comeToHeel` brings it back to the player.
  - `follow` does nothing while it has a bed.
  - A trot waits for a step at the player's heel to land before it starts.
  - `tuckIn` leaves from wherever it is drawn, mid-trot included.
- `scenes/BaseScene.ts`, `sendThePartnerToBed`, asked every frame:
  - It sends the partner to its bed in a room of the player's own house.
  - It brings the partner to heel at the way out.
  - It lets the partner go when the cushion is put away. Somebody else's house has no bed.
  - A decorating redraw leaves the partner on its own cushion, where it moves the partner out of any other piece.
- `base/partnerBed.test.ts` covers the rules and the figure: the trot, the turn, the bubble, resting through the player's steps, coming to heel, and leaving mid-trot.
- `scenes/partnerClaimsItsCushion.test.ts` asks the scene's rule in the real built BOLTHOLE:
  - the trot in from the mat;
  - resting there;
  - coming to heel on the mat and by the stairs;
  - the cushion upstairs;
  - no cushion, and a visit;
  - the cushion put away;
  - the decorating redraw.
- `docs/agents/harbour.md` covers the bed, in the partner's note.

## How it was made

The before is a `?testmode=pixels` build of `main` at f88fccbc1; the after is a
build of this branch. A probe copy of `tools/playtest/oaksTour.mjs --mission=2`
plays the second homecoming on a cleared save to the house door, then:

1. up through the door;
2. one step in;
3. one more up to the table;
4. back down to the mat;
5. out.

It takes a 1200x768 screenshot every 50ms of game time. The frames are cropped
to the game and laid side by side.
