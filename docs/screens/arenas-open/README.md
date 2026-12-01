# Raids six, seven and eight open the arenas

The captain's answer to the first-hour plan, 30 Nov 2026: "raid six should just unlock the battle arena, then raid seven should do the games arena, then raid eight should do the rest of it and I assume on each of these raids we should be given a mission ... to find something for the people that we're unlocking, and then when we come out and we've unlocked that bit, we go and give them the thing and then they give us something". The order is `CLOUD_BANKS` in `src/game/base/harbourCloud.ts`, the missions `src/game/base/bankMissions.ts`, and both were already in place; played end to end, the BATTLE ARENA's belt could not be given back.

| | |
|---|---|
| `before-her-counter-closed.png` | Before, on `main` at `8a1f7882`: the belt home, her greeting, her counter, and closed again with nothing chosen. She is still thinking of the belt and says nothing: her counter resumes the room rather than starting it again, and what she owed was only ever said as a room starts. |
| `after-1-what-she-wants.png` | After (and before, the same): five banks open, the BATTLE ARENA under cloud, and its keeper at her shore past the derby's board, saying what she wants and where. |
| `after-2-the-battle-arena-awake.png` | The sixth homecoming lifts THE BATTLE ARENA alone. THE GAME CORNER's roof stands up out of the cloud past it, and its attendant waits at the edge thinking of the coin case. |
| `after-3-her-counter.png` | The belt home: her greeting, and her counter. |
| `after-4-handed-over.png` | Closed with nothing chosen, she turns to you: "You handed over the CHAMPION BELT." (It read "You handed over Champion belt." for every errand's thing named plainly.) |
| `after-5-a-focus-band.png` | And pays a FOCUS BAND. |
| `after-6-the-game-corner-awake.png` | The seventh homecoming lifts THE GAME CORNER, and the course keeper waits at the next shore thinking of his girl's sun hat. |
| `after-7-the-bay-awake.png` | The eighth lifts the rest of the bay: the gardens, the bandstand and the beach, and nobody is left waiting at a shore. |

## How they were made

`node tools/playtest/arenasOpen.mjs <test-mode build url> <dir> --port=<cdp>` on a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`) of each, each started on a cleared origin: `main`'s for the before (every check holds but the belt's), this branch's for the after (every check holds). The pictures are its `raid-6-counter-closed` (before), and `raid-5-what-she-wants`, `raid-6-the-battle-arena-awake`, `raid-6-her-counter`, `raid-6-reception-pays-1`, `raid-6-reception-pays-4`, `raid-7-the-game-corner-awake` and `raid-8-the-bay-awake` (after).
