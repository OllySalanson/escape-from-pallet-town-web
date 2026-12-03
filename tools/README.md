# tools

Command-line tools that are not part of the game bundle. They are plain Node
(`.mjs`) where they only touch files, and `.mts` run through `vite-node` where
they need to import the game's own source - which is the point: a tool that
re-implements what the game does can disagree with it, and this one cannot.

- `tileset/` - reading a tile sheet, and drawing what the game draws. See
  `docs/tilesets/README.md`.
- `mapcraft/` - drawing a raid map as a short program, checked hard, measured
  against what FireRed's mappers do and looked at before every edit. See
  `mapcraft/README.md`.
- `abilities/` - what the engine can say about an ability, and what abilities
  moved. See `abilities/README.md`.
- `battle/` - `contactSheet.mts` draws every Pokémon on its fight's platform, single or double, plain or shiny, from the same drawing `battleSpritePlacement.test.ts` measures. See `docs/screens/battle-sprite-placement/README.md`.
- `pixelText/` - `bakeGlyphs.mjs` cuts the game's lettering once in a desktop
  browser and writes `src/game/ui/generated/orangeKidGlyphs.json`, so every
  browser stamps the same letters (`src/game/ui/bakedGlyphs.ts` says why).
- `playtest/` - a headless browser for one verification session, and a whole raid
  played through it. See `playtest/README.md`.
- `moves/` - how much of the 151's move list the engine can express, from a
  committed PokeAPI snapshot. See `moves/README.md`.
- `encounters/` - what a raid through each place meets, and what it costs; and
  `frlgWater.mjs`, which reads FireRed's own fishing and surfing slots into the game.
- `sitePlan/` - a festival-style site plan of a whole map as one web page: a
  lettered grid, every place and building named on hover, a panel of what each
  place holds (its Pokémon, secrets, finds and rules), a filter that lights up
  where a Pokémon or a type lives, and a smooth zoom from the whole world to a
  single tile in the game's own art. `npm run site-plan`; see
  `sitePlan/sitePlan.mts`, and `sitePlan/playSitePlan.mjs` to play it in a browser.
- `weather/` - what weather does to a wild fight and to each hunter rung,
  measured over the real engine. See `weather/README.md`.
