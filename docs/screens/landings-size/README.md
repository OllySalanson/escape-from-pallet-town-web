# The pit's ways in are kept inside the map's size, asked without drawing it

As the hall opens, the pit marks the ways in on the map it shows (`BaseScene.landingsOn`). They are kept to the ones inside the map's picture. To know how big the picture was, it drew the whole picture of the vale, every tile, and threw it away. A moment later the hall drew the same picture again for itself.

Now the size is asked of `mapPictureSize`, which for the vale reads the size its file gives, without drawing anything. A new test in `wallMap.test.ts` holds that size to the size the wall's picture is drawn at, on every map, before and after the chain.

## Time

The one long frame after NEW GAME, 390x844 with the CPU slowed 4x, two rounds each, `main` at f5f8f1812:

| | `main` | this branch |
|---|---|---|
| `landingsOn` | 169 ms, 157 ms | 4 ms, 0 ms |
| drawing the wall's picture, all of it in the frame | 250 ms, 248 ms | 113 ms, 169 ms |
| the whole frame | 2.74 s, 2.87 s | 2.87 s, 2.89 s |

The picture is now drawn once, by the hall. The whole frame did not get shorter in these four runs. It moves by more than this saving from run to run on this machine, which was busy (load 5.5 to 8.9 on 8 cores). Part of what `landingsOn` used to pay was also the first look at the vale's map, about 25 ms, which the hall now pays instead.

Raid CONTINUE and harbour CONTINUE do not open the hall, so this does not touch them.

## The same hall

The pit floor hashes the same on both builds (FNV `c0ef7b08`). The two screenshots differ in 347 pixels: in the pit's half of the screen they are 31 single pixels of starlight flipping on and off, and the rest are the torches' flicker.

![The hall at NEW GAME on this branch, 390x844](hall-new-game-390x844.png)

## How it was made

A test-mode pixels build of `main` at f5f8f1812 and of this branch, served by `vite preview`. A headless Chromium at 390x844, three device pixels to one, its CPU slowed 4x through CDP. The game is stepped up to the title, then tapped on NEW GAME. The frame is profiled and each part's time is read off the profile through the build's source map.
