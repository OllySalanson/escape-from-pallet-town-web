# One PROF. OAK once THE BOLTHOLE's key is home

**The fault.** The captain, 12 Dec 2026, playtesting the live game: "I've just returned the key to the bolt hole, and it's confusing because Oak's at the rail, but he's also in the cloud by the poker center." Once the key is handed over, Oak walks to his lab's cloud beside the Pokémon Center with his PARCEL (mission 3) in a thought bubble and waits there. THE RAID ARENA's hall still stood him at the rail as well, because it only asked whether his lab was still under the cloud (`oakWaitsAtTheRail`). So there were two Oaks.

**The fix.** Oak waits at the rail only while his lab is under the cloud *and* he is not the keeper waiting at its edge (`oakWaitsAtHisCloud`). While his parcel is the mission, the yard is where he stands, so walking back into the hall finds the rail empty, along with the ball nobody took, which goes with him. He still meets a raid at the rail when he has somewhere to take the player from there (`BaseScene.oakStandsAtTheRail`). That covers bringing the parcel home ("You've got my PARCEL! Come on, this way!") and bringing the partner home fainted (the walk to Joy's door). His place at his cloud is put away while he walks (`oakLeavesHisShore`), so there is still only one of him. The same rule also fixes a smaller fault. Once his lab had woken, a raid that brought the partner home fainted had him say "I'll walk you!" from an empty rail. Now he stands there to say it.

Every mission handover from 1 to 14 is checked in `src/game/scenes/oneOakAtTheRail.test.ts`. Mission 3's stage was the only one where Oak was drawn twice. At every stage, nobody waiting at a cloud's edge is also out on their own beat in the yard.

## Pictures

Test-mode `pixels` builds, both played by `tools/playtest/oaksTour.mjs --mission=2`. The driver plays the bolthole-key homecoming from a raid's result, then walks back into THE RAID ARENA and up the runner to the rail. It now fails if Oak is standing there. Left/top is `main` at 54c1be9e5, right/bottom is this change.

- `desktop-before-after.png` - 1280x720. Top row is before: Oak at his lab's cloud by the P.C., then Oak at the rail as well. Bottom row is after: Oak at his cloud, and an empty rail.
- `phone-before-after.png` - portrait phone (412x915, DPR 1), game area cropped. The first two are before, the last two are after.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <dir>
python3 -m http.server <port> --directory <dir>
node tools/playtest/oaksTour.mjs http://127.0.0.1:<port>/ <out> --mission=2 --window=1280x720
node tools/playtest/oaksTour.mjs http://127.0.0.1:<port>/ <out> --mission=2 --phone=portrait --dpr=1
```
