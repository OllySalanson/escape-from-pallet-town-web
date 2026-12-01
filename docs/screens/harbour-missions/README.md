# The harbour's missions

Olly, 30 Nov 2026: "on each of these raids we should be given a mission, right, to find something for the people that we're unlocking, and then when we come out and we've unlocked that bit, we go and give them the thing and then they give us something". The plan's version: keepers at each shore of the cloud, wanting something carried home. `src/game/base/bankMissions.ts` is the table; `docs/agents/world-mechanics.md` has the note.

Each bank of THE HARBOUR's cloud has one want, given as that bank comes next. Its keeper waits at the shore - the open ground at that bank's cloud - with the thing in a thought bubble, and says where it is when spoken to. The raid that lifts the bank brings the keeper home, still thinking of it, and the thing is handed over there.

The bubble is the want, so a mission's giver wears no "!" on top of it, at the shore or at home. They are not the vale's locals, whose tales put a square on THE MAP: those wear nothing at all now (`docs/screens/locals-unmarked/`).

| Bank | Who wants it | The thing, and where it lies | What they give back |
|---|---|---|---|
| HARBOUR SQUARE | Nurse Joy (Oak tells you at the rail) | MEDICINE BAG, MILLBROOK | Leftovers |
| THE DOCKS | Angler Ned | TACKLE BOX, THE ANGLERS' STAGE | A GOOD ROD |
| THE QUAY | Brock | BROCK'S CRATE, GREYSTONE PEAKS | TM39 Rock Tomb |
| THE GREEN | Gardener Ivy | WATERING CAN, THE KITCHEN GARDEN | Three Sitrus Berries |
| THE LONG PIER | Dock Worker Sid | SHIP'S BELL, GULL STRAND | Five Great Balls |
| THE BATTLE ARENA | Reception | CHAMPION BELT, THE GREY STONES | A Focus Band |
| THE GAME CORNER | The attendant | COIN CASE, THE HONESTY BOX | 1500 Pokédollars |
| THE PROMENADE | Course Keeper Bram, for his girl | SUN HAT, THE LOST PICNIC | A Pika Cushion |

## Before

| | |
|---|---|
| `before-01-oak-over-you-go.png` | Today, at `731eb783` (#1101): Oak hands the partner over, says what a raid is, and over the rail - with nothing to go out for but the job. |
| `before-02-the-docks-shore.png` | Today: one bank home and THE DOCKS next, and nobody at their shore. |

## After

| | |
|---|---|
| `game-01-oak-gives-the-first.png` | A new game: Oak tells the square's want as he hands the partner over. |
| `game-02-the-angler-at-the-shore.png` | THE DOCKS come next: the ANGLER waits at the square's east edge, his tackle box in a bubble. |
| `game-03-what-he-wants.png` | Spoken to, he says what and where. |
| `game-04-the-battle-arena-at-its-shore.png` | Five banks on: the Battle Arena's keeper at the promenade's edge, the belt in his bubble. |
| `game-05-the-course-keeper-at-his-shore.png` | Seven on: the course keeper, thinking of his girl's sun hat. |
| `game-06-he-gives-something-back.png` | THE DOCKS awake and the tackle box home: the ANGLER takes it on his jetty and gives a GOOD ROD. |
| `game-08-home-thinking-of-it.png` | Home on his jetty with THE DOCKS awake, the tackle box in the vault: still thinking of it. |
| `icons.png` | The new things beside the old, at 8x: medicine bag, ship's log, old rod, Oak's parcel, then the tackle box, watering can, ship's bell, champion belt, coin case and sun hat (`scripts/draw-errand-icons.mjs`). |

## How they were made

On a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`) on stepped frames, the before pictures on one of `731eb783` (`git archive` into a scratch folder): 02, 03 and 08 by `node tools/playtest/harbourCloud.mjs <url>?testmode=pixels <dir> --port=<cdp>`; the rest by seeding `raidProgress.cloudEarned`/`cloudLifted` (and, for 06, a TACKLE BOX in the vault) and walking to the keeper; 01 by playing a new game's choice at the rail and reading on through Oak's words. `icons.png` is the ten icons side by side, scaled 8x by nearest neighbour.
