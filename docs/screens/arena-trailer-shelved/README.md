# THE RAID ARENA's trailer, shelved

The captain, 1 Dec 2026, testing as a new player: "the video that plays at the beginning where the Charizard flies down and attacks you ... I just want to get rid of that completely now. We can save it for later".

`ARENA_INTRO_SHOWN` in `src/game/cutscene/arenaIntro.ts` is the one switch, and it is off: the Arena's door is a door on every save, and the Gym Guide no longer asks WATCH THE REEL AGAIN?. The scene, script and forest stay; setting the switch back to `true` brings it all back (`docs/agents/raid-arena.md`).

| | Through the Arena's door, one raid behind the save, trailer never seen |
|---|---|
| Before | ![before](before-door.png) - the trailer's first beat, the forest at night |
| After | ![after](after-door.png) - the great hall, straight through the door |

A brand new game still opens at Oak's rail, as it did before (`new-game-start.png`): the first raid never played the trailer.

Made with a scratch driver against two `VITE_EPTW_TEST_MODE=1` builds (switch on, switch off) at `PIXEL_WINDOW` with `?testmode=pixels`: clear the save, start a new game, take Squirtle with `takeStarterForDriver`, seed `raidRecord` with one raid, reload, then `walkIntoBase(page, 'raid-arena')` stepped, stopping on the first frame of the trailer or of the hall. The save after it read `arenaIntroSeen: true` before and nothing after.
