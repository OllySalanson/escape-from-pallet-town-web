# The yard's chevron points at Joy when only Joy can help

Found on the softlock-picker pass of 6 Dec 2026. Played from NEW GAME on a test-mode pixels build at 800x600:

1. Mission 1 won first try (raid 1).
2. Mission 2 lost on the clock to BRUNO's last stand, so both Pokémon fainted (raid 2).
3. The tab reloaded as Oak said "CHARMANDER needs JOY first. I'll walk you!"
4. CONTINUE.

`raid-2-lost-everybody-fainted.storage.json` is that save; `act start --storage=<it>` and CONTINUE boots into it.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| The chevron stands over THE RAID ARENA's door. Up the carpet, the rim only refuses: ![](before-rim.png) | The chevron points down the avenue, and stands over Joy's door: ![](after-at-joys-door.png) |

Joy heals both for nothing. Back out in the yard, with somebody able to fight, the chevron points to the Arena again (`after-healed.png`). While the Center is still under the cloud nothing changes, because Oak revives the team in the hall and the Arena is the way on (`SaveManager.reviveWhileTheCenterIsShut`).

The rule is `yardWayMarkDoor` in `src/game/hub/firstRaid.ts`, asked by `BaseScene.showTheWayToTheArena`. The pictures were taken with `tools/playtest/ai-player/act shot`.
