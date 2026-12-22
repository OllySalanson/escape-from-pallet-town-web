# Oak walks you, and tells you why the arena is there

The captain, 12 Dec 2026: "I think Oak should just walk you. You shouldn't have
control over the keys, he'd take you to the place, and then you chat with the
person, then he takes you back, and maybe along the way, he can explain a bit
of the backstory of why the Raid Arena is there and why you need to go in, and
what you can do in the raid arena. And you can just say it as you're walking
along".

**The feeling:** when Oak walks you down FOSSIL AVENUE, you feel like a guest
being shown round the town by somebody who knows it. You tell a friend: "the
professor walks you round and tells you about the pit as you go."

Every picture is the game in a test-mode build (`VITE_EPTW_TEST_MODE=pixels`),
played by `tools/playtest/oaksTour.mjs --mission=1`: at 1280x720
(`--window=1280x720`) and on a phone held upright (`--phone=portrait`). Before
is `main` at `38495b05a`; after is this branch.

## 1. Out of THE RAID ARENA's door, Oak walks you

Before, Oak said where you were going and the yard was yours: a red floor arrow
at the foot of the screen, and down the avenue on your own keys. After, he says
it and walks you there. A step behind him, you go where he goes, and no arrow,
WASD or pad press moves you. The driver holds a key against every frame of
every walk and fails any step that was not onto the next tile of the walk.

![Before: the yard yours, the floor arrow at the foot of the screen](1-before.png)

![After: Oak walks you, saying his first line as he goes](1-after.png)

On a phone:

![Before, phone](1-before-phone.png) ![After, phone](1-after-phone.png)

## 2. The tale, a line a walk

Oak tells it over his head in the harbour's own speech bubble, one short line
on each walk, with nothing to press through (`base/arenaTale.ts`). A line is
only begun while the walk has time left to read it, so a walk never ends
mid-line. Each line is said once per save (`raidProgress.arenaTaleTold`), so a
later walk, or a reload, goes on from the next line. Where the bubble over his
head would cover your head or your partner's, as on the walk along the shore,
it hangs under his feet instead.

The first mission's four walks tell the why:

| Walk | Oak says |
| --- | --- |
| Out of the arena to JOY | That pit opened in a storm. |
| On from JOY to the POLICEMAN | Its cloud swallowed our town! |
| Back to THE RAID ARENA's door | So we built THE RAID ARENA! |
| Up the hall to the rail | Jump in, bring things back! |

![On the way to the POLICEMAN, the bubble hung under him](2-to-the-policeman.png)

![Back to the arena's door](2-to-the-arena.png)

![Up the hall to the rail, where you jump](2-up-the-hall.png)

Later missions each have a single walk long enough for a line: "Your finds lift
the cloud!", "Down there's GREYSTONE VALE.", "All we lost fell in there.", "Its
telescopes see it all.", "The pit replays every raid!", and "Ah, but I do go
on!" Each line is true of the game: the telescopes stand at the rail, the pit
plays a raid back as it comes home, and a mission's thing brought home lifts a
piece of the cloud.

![Mission 2: "Your finds lift the cloud!"](2-mission-2.png)

## Directions weighed

- **Oak's tale in his dialogue box, as a stop at each keeper.** Rejected: the
  captain asked for it said "as you're walking along", and a box held on a
  walk is the wall of words his taste bans.
- **The whole tale on the first walk.** Rejected: a 20-tile walk takes three
  seconds, so it holds one line read in stride. Ten lines would have meant a
  slow walk or a wall of text.
- **Picked: one line a walk, over his head, and only if it fits.** It is told
  across the walks of the first missions and never repeated.

The benchmark is FireRed's opening, where Oak catches you at the edge of
Pallet Town and walks you to his lab with the keys not yours. This keeps that,
and adds something to read on the way.
