# A phone's first load

Olly, 3 Dec 2026: "There's a latency issue on mobile, and like I have to load
it a few times to get the bar to go all the way."

## What was wrong

- **Seven hundred requests.** The boot asked for every Pokémon front and back,
  every follower, every icon and every figure as its own file: about 700
  pictures, half a megabyte in all. On a phone's network each request is a
  round trip, and it is the round trips that cost.
- **Six at a time.** Phaser asks an Android phone for six files at a time, a
  rule from HTTP/1.1. GitHub Pages speaks HTTP/2, which carries any number
  down one connection.
- **No time limit.** A request that died under the phone (a dropped signal, a
  cell change) was waited on for ever, so the bar stopped short of the end.
  Phaser's `loader.timeout` never reaches a file: each file's own settings
  carry a timeout of 0 that is merged over it. A reload got further only
  because what had come by then was in the cache - "a few times".

## What changed

- The small pictures ship as six packs, a folder each, the PNGs' own bytes
  back to back (`src/game/assets/assetPacks.ts`). The boot fetches the packs
  and loads every texture from the same bytes, under the same key.
- Every scene's loader is watched (`src/game/assets/steadyLoading.ts`): a
  request silent for 8 seconds is dropped and asked again, a failure is asked
  again after 0.5, 1.5, 4 and 8 seconds, and the boot never gives up on a file
  that can still come.
- 32 files at a time, on every phone.

## Measured

`tools/playtest/phoneLoad.mjs`: an Android phone's user agent at 412x915, an
empty cache, Chrome DevTools' network presets, against a build served as
GitHub Pages serves it (`tools/playtest/pagesLikeServer.mjs`: HTTP/2, gzip,
`max-age=600`). The same driver against the live site gave 26 and 30 seconds
on 4G and 81 on slow 4G before, so the local server is a fair stand-in. The
machine was shared and busy; each 4G figure is two runs.

| First load, to the title | Before | After |
| --- | --- | --- |
| 4G (150 ms, 9 Mbit/s) | 27 s, 30 s | 7.0 s, 7.6 s |
| Slow 4G (563 ms, 1.4 Mbit/s) | 81 s | 18 s |
| Loading bar alone, 4G | 24 - 26 s | 4.2 - 4.7 s |
| Second load within ten minutes, 4G | 22 s | 5.9 s |
| Half a percent of picture requests never answered, 4G | stuck at 99 % (gave up at 85 s) | 5.8 s (with 58 requests, none happened to be held) |
| A tenth of picture requests never answered, 4G | - | 12.5 s, 12.8 s (two held each, dropped at 8 s and asked again) |
| Requests at boot | about 1,000 | 58 |

The time before the bar appears (2.8 s on 4G, 10 s on slow 4G) is the game's
script, 1.4 MB gzipped, which this change does not touch. It has since been split
so the title needs only part of it: `docs/screens/script-split/`.

## Pictures

A 4G phone, at the same moments of the same load:

| | 5 s | 10 s | 20 s | Title |
| --- | --- | --- | --- | --- |
| Before | ![](before-4g-05s.png) | ![](before-4g-10s.png) | ![](before-4g-20s.png) | ![](before-4g-title.png) (27 s) |
| After | ![](after-4g-05s.png) (title fading in) | | | ![](after-4g-title.png) (7 s) |

One request in two hundred never answered:

| Before, 80 s in | After |
| --- | --- |
| ![](before-stall-80s.png) | ![](after-stall-title.png) (5.8 s) |

Before, the two requests that never came were `followers/omanyte.png` and
`pokemon/front/35.png`; Phaser was still waiting on both when the driver gave
up.

## How to make them again

```bash
npx vite build --outDir /tmp/eptw-after
node tools/playtest/pagesLikeServer.mjs /tmp/eptw-after --port=48445 &
node tools/playtest/phoneLoad.mjs https://localhost:48445/escape-from-pallet-town-web/ --network=4g --shots=docs/screens/phone-load/raw
node tools/playtest/phoneLoad.mjs https://localhost:48445/escape-from-pallet-town-web/ --network=4g --stall=0.005
```

The before figures are the same commands against a build of the commit before.
