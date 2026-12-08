# Into a fight, the world goes to pieces

**The feeling:** when a Pokémon jumps out of the grass, the player's heart
skips. The screen flashes, the world comes apart under their feet, and the
fight is on. Ten fights in, they can tell a trainer from a wild one, and a
hunter from both, before a word comes up.

**Before:** every fight in a raid opened on the same 180ms fade to black: the
first PIDGEY, a trainer who walked up, and the hunter who caught the player.

**After:** two flashes, then the world goes to black a tile at a time, on the
map's own 16-pixel grid, each tile's square growing from its middle in four
whole-pixel steps, in rings round the player (`src/game/world/battleWipe.ts`).

| The fight | Which way the rings run | The flashes |
| --- | --- | --- |
| A wild Pokémon (grass, water, a shimmer, one standing about) | out from the player's feet: it burst out at them | white |
| A trainer, or a guard that charges | in from the edge of the screen; the player is the last thing left | white |
| The hunter | in, as a trainer | the red of its glow round the screen |

It takes 720ms, the flashes the first 200ms of it, and the raid clock is not
charged while it runs. A player who asks for reduced motion keeps the plain
fade.

## Pictures

Every frame is the 400x256 stage at its own size, one game pixel to a pixel,
on the square of MILLBROOK where a new save's first raid lands.

- `before-fade.png` - today, at 0, 60, 120 and 170ms: the same fade for every
  fight.
- `after-wild.png` - a wild Pokémon, at 50 (the first flash), 260, 360, 460,
  560 and 660ms: the world goes from under the player's feet outward.
- `after-trainer.png` - a trainer, at the same times: the rings start at the
  screen's farthest corners and close in, and the player is the last thing
  left.
- `after-hunter.png` - the hunter: the same closing in, its flashes red.

## Benchmarks, and the directions not taken

- **FireRed** never cuts straight to a fight: the screen flashes, then comes
  apart in a pattern chosen by the kind of fight and where it is. The flashes
  and a pattern that can be read come from here.
- **EarthBound** tells who got the jump on whom by the colour of its swirl.
  The hunter's red comes from here.
- **Chrono Trigger** has no transition at all: the fight happens on the map.
  Not taken: the battle here is FireRed's own screen, and a cut to it needs a
  doorway.

Two other directions were weighed:

- **A Poké Ball iris for trainers, horizontal slices for wild ones**, in the
  manner of FireRed's own patterns. Not taken: it is FireRed's look rather
  than this game's, and it needs two pieces of art where one rule on the map's
  own grid says both.
- **The pounce**: the camera punches in on the player in whole zoom steps and
  the foe's black outline leaps across the screen. Not taken: it gives the
  foe away before the battle's own entrance slides it in, and it is the same
  for every kind of fight.

## How they were made

Against test-mode pixel builds of `main` and of this branch
(`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`, served by
`vite preview`): a new save deployed with `deploy()` from
`tools/playtest/deploy.mjs`, Oak's first word read, then each kind of fight
started on the landing tile with `transitionToBattle` and the loop stepped
10ms at a time, a picture at each time named.
