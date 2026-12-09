# A fight after dark is fought in the dark

**The fault.** From #1713 a raid at night wears THE HARBOUR's night: the vale under a deep blue wash, its windows lit. But the moment a fight started, the screen was full noon - a bright cyan sky and green grass under `NIGHT 4:39` a second earlier - and back to night when it ended. Every wild Pokémon, trainer and hunter met after nine o'clock by the player's own clock did it.

**The fix.** The dark is a fact about the place, as the weather is: `WorldScene.transitionToBattle` hands the fight the wash the world is wearing where it starts (`BattleSceneData.wash`, from `fightWash` - none in a room laid beside the map, where the night is outside), and the battle's backdrop is drawn under it (`washedBackdrop` in `src/game/scenes/battleBackdrop.ts`: the same colour at the same strength, mixed in as the vale's wash is blended over its art). The Pokémon, the HP plates and the command panel are drawn over the backdrop and never washed, as figures and words stand clear in the vale at night. A dusk raid's fight takes the dusk's warm wash; a day raid's is unchanged; a bout for show in the harbour has no wash. A fight written down for a reload keeps its wash.

## Pictures

`before-after-desktop.png` - 1280x720. Top: `main` at 0172636a1; bottom: this change. Left: High Moor at night, the step before the grass; right: the fight it started. (The two raids met different Pokémon; the seed does not pin the encounter.)

`before-after-phone.png` - the 390x844 phone (`--phone=iphone`). Left: `main`; right: this change.

## How they were made

Each side is a test-mode `pixels` build (WebGL, so the wash is drawn as a player sees it) served by `vite preview`, played by `tools/playtest/raid.mjs` with the page's clock at night:

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <dist>
node tools/playtest/raid.mjs http://127.0.0.1:<port>/ --pixels --window=1280x720 --clock=night \
  --shot=<dir>/raid.png --shot-battles --fight --seed=7 --via=96:99 --skip-contract --attach=<cdp port> --fresh
```

and with `--phone=iphone` (seeds 3 and 19) for the phone. `--via=96:99` walks the raid up to HIGH MOOR through the Drovers' Fold's grass, where a fight is met.
