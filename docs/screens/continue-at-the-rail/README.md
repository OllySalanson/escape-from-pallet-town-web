# CONTINUE before the first jump opens at the rail

A new friend picks CHARMANDER at THE RAID ARENA's rail, says YES (the save is written then), and closes the tab while BLUE is still talking. CONTINUE used to bring them back outside on FOSSIL AVENUE with nothing on the screen but ARROWS WALK: no Oak, and nothing pointing back in to the rail (the old-saves bug hunt of 15 Dec 2026, finding F3). Now CONTINUE on a game that has never jumped opens in the hall at the top of the runner, facing the rail, with Oak beside it and SPACE LOOK DOWN drawn, where the walk after choosing ends. Every game that has jumped still opens on FOSSIL AVENUE.

| Before: CONTINUE, on FOSSIL AVENUE | After: CONTINUE, at the rail |
|---|---|
| ![](before.png) | ![](after.png) |

And SPACE there does what the keys line says: the pit, and one JUMP IN, as before the tab was closed.

![](after-look-down.png)

All three were taken with `tools/playtest/continueBeforeTheJump.mjs` at 1280x720 on the hunt's own storage (`f3-old-build-just-chose-partner.storage.json`, a game started on the morning's build; its save is `src/game/save/realSave.choseThenClosed.fixture.json`), against `VITE_EPTW_TEST_MODE=pixels` builds served from the build folder: `main` at `52e34fe78` for the before, this change for the after (`--look` for the look down). The same script with `--live` on a plain dev-server page, at real speed, lands in the same place.
