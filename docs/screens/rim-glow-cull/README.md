# The rim glow's sheet skips squares nowhere near its band

The light over the pit's kerb is a sheet of 32-pixel squares the whole way round the rim, painted once per hour's light as the hall opens (`base/pitGlow.ts` `paintRimGlow`). Every pixel of every square round the rim was asked how far out from the rim it lay. Most of those squares are the hole or the hall's floor, nowhere near the band of light.

Now each square is asked once, from its middle, whether any of it could be in the band (`nearTheBand`), and passed over if not. The margin is the distance from a square's middle to its corner, and a pixel more. A new test in `pitGlow.test.ts` asks every pixel round the rim with any light in it for its square, and fails if the margin is cut to nothing.

## The same sheet

- **In Node:** the sheets for day, dusk and night hash the same as `main`'s (`49070d31324ecd27`, `8d19e4aa266dc391`, `95048ce72c33d93b`).
- **In the browser:** at NEW GAME, 390x844, the `arena-rim-glow-night` texture hashes the same on `main` and on this branch (FNV `70b28e2c`). The two screenshots differ in 198 pixels, all where the torches flicker and the stars twinkle.

![The hall at NEW GAME on this branch, 390x844](hall-new-game-390x844.png)

## Time

`paintRimGlow` in the one long frame after NEW GAME, 390x844 with the CPU slowed 4x, two rounds each, `main` at 0e3be0e0f:

| | `main` | this branch |
|---|---|---|
| painting the rim glow | 245 ms, 249 ms | 131 ms, 141 ms |

In Node it is 70 ms to 33 ms. The rest is the squares that are in the band, which are painted as before.

## How it was made

A test-mode pixels build of `main` at 0e3be0e0f and of this branch, served by `vite preview`. A headless Chromium at 390x844, three device pixels to one, its CPU slowed 4x through CDP. The game is stepped up to the title, then tapped on NEW GAME. The frame is profiled and `paintRimGlow`'s time is read off the profile through the build's source map; the texture is hashed in the page.
