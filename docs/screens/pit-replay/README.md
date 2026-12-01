# The pit plays the raid back

The first-hour plan Olly picked on 30 Nov 2026, home from a raid: "Today's result card first ... Then the pit replays the raid from above: Sam's route in yellow, and a red one a step behind it all the way. Oak: 'That gasp was him.' BLUE climbs out of the pit and reads it like homework: 'Market, fountain, south lane. Predictable.' That is the only warning." `src/game/world/raidMemory.ts` (`replayAt`) is the rule, the portal in `src/game/base/arenaPortalView.ts` draws it, and `docs/agents/raid-arena.md` has the note.

*You come home, and the pit shows you exactly where you went: down to the street you walked, your route drawing itself in gold, and then a red one coming in behind you. That was him. And there he is, climbing out of the pit beside you, saying where you went like it was obvious.*

| | |
|---|---|
| `before-1-words.png` | Before, on `main` at `cf2fee85`: a first raid walked a little way and caught by its hunter, home with Oak at the rail. Oak's words... |
| `before-2-then-the-hall.png` | ...and then the hall, and nothing else. |
| `after-1-words-first.png` | After: Oak's words come first, and the replay waits under them. |
| `after-2-going-down.png` | Then the portal opens on the pit and goes down to where the raid walked. |
| `after-3-the-walk.png` | Down there it is the place itself, as THE MAP draws it, and the walk draws itself in gold from the way in. |
| `after-4-the-red-one.png` | The player stood waiting; the half-minute is cut short, and the hunter's run comes in from the edge in red. |
| `after-5-caught.png` | Caught: the red square on the gold one. |
| `after-6-oak.png` | Oak names the red line. No gasp this raid (it was never on air), so he points at it instead. |
| `after-7-blue-climbs-out.png` | BLUE climbs out of the pit beside the player, over the fence he vaulted in the hand-over. |
| `after-8-predictable.png` | "MILLBROOK. Predictable." The first raid only went through the one place. |
| `after-9-back-over.png` | And back over the rail he goes. Said once: the next replay is played without it. |

## How they were made

`node tools/playtest/pitReplay.mjs <test-mode build url> <dir> --port=<cdp>` on a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`) of each, each on an origin with nothing stored: `main`'s build with `--before`, this branch's for the after (every check holds). Its shots `before-1-words` and `before-3-the-hall` (before), and `1-words-first`, `2-going-down`, `4-the-walk`, `5-the-red-one`, `6-caught`, `7-said`, `8-blue-over-the-rail`, `9-said` and `10-blue-over-the-rail` (after). The driver seats Oak at the rail by putting the harbour's cloud back on the save before coming home, as it is on a first raid home.
