# A save from before 12 Dec packs the default again

The old-saves bug hunt of 15 Dec 2026, F1. This is a real beta save from 12 Dec, on mission 4, written before the rack learned to keep only the counts the player set. It remembered its pack whole: `{"potion":3,"poke-ball":1,...}`, the default's counts from when the chest was short. Oak has since put five Poké Balls in the chest. The player presses CONTINUE and opens THE ARMOURY RACK in THE RAID ARENA.

| Before | After |
| --- | --- |
| ![before](before.png) | ![after](after.png) |
| The SATCHEL holds **1 Poké Ball and 1 Potion**, and the other four balls stay in the chest. The raid goes down with that, and the door writes `{"potion":1,"poke-ball":1}` back into the save, so every raid after it is just as lean. | The default packs again: **3 Poké Balls and the 1 Potion** the chest has. The raid goes down with that, and the save keeps `lastPackChosen: {}`, so nothing of the default is kept as a choice. The next rack packs 3 again. |

Made with `tools/playtest/leanPack.mjs --save=<file>` against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>`), one of `main` before the fix (`--before`) and one with it, at 1280x720, in the machine's WSL Chromium (`--port=` from `fm-browser.sh`):

    node tools/playtest/leanPack.mjs <build dir> <out dir> --save=<save file> [--before] [--port=<CDP port>]

The pictures are the driver's `old-save.png`. The save is `src/game/save/realSave.leanPack.fixture.json`.
