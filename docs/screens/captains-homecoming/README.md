# The captain's homecoming

The captain, 10 Dec 2026: "I think Oak should lead you to the policeman you
talk to the policeman and then Oak leads you back to the rail and you jump back
in. Then when you get the bolt hole, he should take you to the bolt hole and
show you your new home, and your Pokemon can jump on its little bed, and it's
all nice. And then Oak says, You're now free to explore and explains how to
unlock more of the map by doing missions, and it should also be clear that you
can just free play and raid if you want to, or do missions to unlock more of
the harbour."

His go, on the draft: "just do whatever you think is best". Built as he
described it - brisk, shown rather than told, the jump after raid 1 the
player's to take when they choose - with firstmate's three picks made final:
Oak walks a step ahead of the player, not beside them; the partner stays on its
bed until the door, as the captain picked on 7 Dec; and Oak's free-to-explore
line is the one below. Every picture is the game at 1280x720 in a test-mode
build: before is main at `ab58db9e8` (round 9's build), after is this branch.

## 1. Oak leads you, a step ahead

On every walk home - to JOY, on to the POLICEMAN, to THE BOLTHOLE's door and
back to the rail - Oak steps out in front of the player onto their own way
while he says where they are off to, walks it ahead of them with a tile
between, and steps off it near whoever they are going to. Before, he set off
beside them at their pace, and could never get ahead of them.

Before (#1810's build, `dd786c0f2`, the walk main has), he comes up behind the
player to the POLICEMAN; after, out of THE RAID ARENA's door he is a step ahead
of them down FOSSIL AVENUE, on the way to JOY:

![Before: Oak behind the player at the POLICEMAN](1-lead-before.png)

![After: Oak a step ahead of the player down the avenue](1-lead-after.png)

A player who stands is waited for; one who goes their own way is never waited
for, and stood on the way Oak has still to walk, he goes round them straight to
his place.

## 2. Home from raid 1, Oak leads you back to the rail

Before: the POLICEMAN's want said, Oak says "To the rail! And mind that
MEOWTH!" and walks off up the avenue alone. The player is left in the yard, the
edge arrow pointing at the arena.

![Before: left in the yard as Oak goes alone](2-rail-before.png)

After: that line starts one more walk like his others, Oak a step ahead to THE
RAID ARENA's doorstep. In the hall he went in first: he stands on the runner two
tiles in front of the mat, and leads them up it. He pushes the great doors if
they are shut and waits while they swing - a player held behind him waits
behind him rather than sliding round - then steps off the runner at the top to
his place at the rail, the runner's arrows lit to it. The jump is the player's
to take when they choose. No new words.

![After: on the hall's mat, Oak on the runner in front of them](2-rail-after-into-the-hall.png)

![After: up through the great doors behind him](2-rail-after-up-the-runner.png)

![After: Oak in his place at the rail, the jump theirs](2-rail-after-at-the-rail.png)

## 3. The partner jumps onto its bed, and rests there

The last step of its trot onto the BALL CUSHION, halfway (left before, right
after): it was a step, and is now a jump, twice a trot step long and up in an
arc twice a hop's height.

![The last step onto the cushion: a step before, a jump after](3-bed-onto-it-before-after.png)

Then it rests on its cushion while the player walks about the room, and comes
back to their heel at the door mat, as the captain picked on 7 Dec: unchanged.

## 4. Out of the house: free to explore, and the parcel at his lab

Before: out of THE BOLTHOLE, Oak calls after the player - "Wait! My PARCEL's
lost on HIGH MOOR." - and stamps MISSION 3's ribbon at the door.

![Before: Wait! called off the doorstep](4-out-of-the-house-before.png)

![Before: the parcel's ribbon at the door](4-parcel-before.png)

After: he says one box while the camera looks along the cloud to his lab, where
the cloud gives a pixel each way and settles, as it does when somebody walks
into it (seen in motion, not in a still):

> OAK: "You're free to explore now! Raid as you like, or do missions to open up more of the harbour."

![After: Oak's free-to-explore line over the cloud on his lab](4-out-of-the-house-after.png)

The camera comes back and Oak walks to his lab's cloud with the parcel in his
thought bubble. Walked up to there, he says it, and its ribbon comes down the
first time.

![After: the parcel said at his lab's cloud, its ribbon down](4-parcel-after.png)

## How they were made

`tools/playtest/oaksTour.mjs --mission=1` and `--mission=2 --window=1280x720`
against each test-mode build, served at `/`; the before side of beat 2 is
round 9's `firstRaid.mjs --catch --try-the-ride --greedy --home --window=1280x720`
on the same main build. The before of beat 1 is `oaksTour.mjs --mission=1` on
#1810's head. The bed pictures are the room cropped from each build's frame and
set side by side with ffmpeg's `hstack`. Beats 1 and 2's after pictures are this
branch at `759a918a7`, the lead pictured by the tour itself the first frame Oak
is a step ahead (`oak-a-step-ahead`); beats 3 and 4's are its build before
firstmate's picks, `6e1ccd193`, whose bed jump, line and parcel are unchanged.
