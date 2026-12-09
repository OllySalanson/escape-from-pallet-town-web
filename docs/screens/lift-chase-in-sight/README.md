# The lift's hunter comes in sight

**When** the player lifts the thing they came for, **the player feels** the walk out turn into a getaway, with somebody on their heels, **and tells a friend** "BLUE turned up right behind me the second I grabbed the bag, and I legged it to the bike".

## The problem

Round 4 of the first-session critic (9 Dec 2026) ranked this first: the run out is empty, and the hunter is never seen. Lifting the thing sent a hunter from 14 to 22 steps away, out of sight, with a two-second head start. On both guided raids a quick player left it twenty or more steps behind. It was never once on screen on the walk to the ride, and only the replay at home said it had been there.

## The change

- **It comes in sight.** The lift's hunter now arrives on the player's screen, 4 to 10 steps off, on the far side of them from the ride, where it can see them (`HunterPack.comeFor`'s `sight`, from `WorldScene.packSight`). Where no tile on the screen will do, it comes from out of sight as before.
- **It waits for the player to set off.** Its "!" holds until the player's first step, then for `HUNTER_IN_SIGHT_SET_OFF_MS` (a second and a half) more, so they see it start. If they never move, it comes once the head start is out (`LIFT_CHASE_HEAD_START_MS`). A quick player and a slow one start with the same gap, so reaction time is not what costs them. What costs them is stopping on the way.
- **A refused find while hunted shakes no.** A full pack's "No room for ..." box stopped the walk in the first play of this change, and LORELEI caught up while it was read. With a hunter after the player, a refused find shakes no over their head and the walk goes on, as a find that fits already does (#1706). Only the raid's stake still says it in a box. SPACE still answers, and the pack's one box of the raid is kept for later.

| Before (main at b558091b2) | After |
|---|---|
| ![](before-raid-1.png) | ![](after-raid-1.png) |
| Raid 1: JOY's bag is lifted. No hunter on screen, and none is seen on the walk out. | BLUE is on screen to the east with his "!". The bike waits under the cloud, top left. |
| ![](before-mission-2.png) | ![](after-mission-2.png) |
| Mission 2, on the way out with the key. LORELEI is more than 20 steps back. | The same spot. LORELEI follows on screen, bottom right, and a townsperson calls "Mind your backs!". |

## Why a second and a half

The first build let the hunter run on the player's first step. Raid 1 caught the test driver on the walk out, so the chase was swept over every place either guided mission lays its thing: 30 places for JOY's bag and the key's one, 31 walks to the ride with the hunter's real searches. The walkers are a quick one (50 ms at each corner), a steady one (120 ms), a hesitant one (250 ms), and walkers who stop half way for one second or for two and a half.

| The hunter | Quick | Steady | Hesitant | Stops 1 s | Stops 2.5 s | On screen |
|---|---|---|---|---|---|---|
| Today: out of sight, 2 s head start | 0 caught | 0 | 0 | 1 | 4 | 3 to 8% of the walk |
| In sight, runs at the first step | 0 (2 to 3 tiles behind) | 0 | 14 | 26 | 30 | 79 to 91% |
| **In sight, runs 1.5 s after the first step** | **0** | **0** | **0** | **3** | **27** | 15 to 41% |
| In sight, runs 2 s after the first step | 0 | 0 | 0 | 0 | 16 | 12 to 29% |

At 1.5 s, nobody who keeps walking is caught, hesitation and all, and a real stop is a fight. The hunter is always seen arriving, and it stays on screen for a sixth to two fifths of the walk. Today it is on screen for under a tenth.

## How it was made

`tools/playtest/firstRaid.mjs --catch --shots` (frame `the-mission-found`) and `tools/playtest/keyRaid.mjs` (frame `the-way-out`), on a test-mode build at 1280x720. The before pictures are round 4's, on main at b558091b2. Plays of the after build:

- Raid 1: BLUE on screen, 11 tiles off at the first corner and 11 at the ride.
- A second raid 1 with its bag further out: BLUE 10 tiles back at first, 4 at the ride; the result card says OUT WITH BLUE ON YOUR TAIL.
- Mission 2: LORELEI 11 to 9 tiles back, and every check passed.

The driver changed in two ways:

- **Its walk takes straight runs.** A plain breadth-first route turned on nearly every other tile across open ground and stood 250 ms at every corner. The sweep's "driver" walker was caught 8 times in 31 even on today's main.
- **A blocked walk goes on at once.** After a walk that stopped short of the ride, it used to wait three seconds for an ending that was not coming. That is how BLUE caught it in Millbrook's plaza, behind three townsfolk.
