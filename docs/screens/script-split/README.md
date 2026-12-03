# The game's script in two parts

Olly, 3 Dec 2026: "There's a latency issue on mobile ... I have to load it a
few times to get the bar to go all the way." The first fix put the boot's
pictures in packs and asked again for any download that stalled
(`docs/screens/phone-load/`). What was left before the bar could even be
drawn was the game's one script: 5.3 MB, 1.5 MB gzipped, every screen of the
game, which had to arrive whole first.

## What changed

- **The title needs only part of the script.** Every scene past the title -
  the harbour, raids, battles, the menus, the map maker, 26 in all - is a
  second part (`src/game/gameScenes.ts`). The first part is the title, the
  boot, HELP, SETTINGS and FEEDBACK, and the save and data they read.
- **The second part comes while the title is up.** The boot asks for it once
  its bar is full, so it never slows the bar; it is fetched by the boot's own
  rules (`src/game/assets/laterScript.ts`): a download silent for 8 seconds is
  dropped and asked again, a failure is asked again after 0.5, 1.5, 4 and 8
  seconds, coming back online asks again at once, and a file gone in a publish
  reloads the page once, as the page's own boot guard does.
- **Pressing NEW GAME before it has come is fine.** Each later scene's place is
  held by a stand-in (`src/game/scenes/StandInScene.ts`), which shows the boot's
  bar filling with the part's own download, honestly by bytes, and hands over
  to the real scene, with what it was started with, the moment it arrives
  (`src/game/laterScenes.ts`).

| Pressed NEW GAME at once, slow 4G | When the part has come |
| --- | --- |
| ![](after-new-game-waiting.png) | ![](after-new-game-arrived.png) |

## Measured

`tools/playtest/phoneLoad.mjs` against a production build served as GitHub
Pages serves it (`tools/playtest/pagesLikeServer.mjs`), an Android phone at
412x915, an empty cache, Chrome DevTools' network presets. Before and after
were run back to back on the same busy machine; medians of three 4G runs and
two slow 4G runs.

| | Before | After |
| --- | --- | --- |
| Script before the bar can show | 5.3 MB (1.5 MB gzipped) | 3.6 MB (0.93 MB gzipped) |
| Bar shows, 4G | 2.7 s | 2.0 s |
| Title, 4G | 5.6 s | 4.7 s |
| Bar shows, slow 4G | 10.4 s | 7.5 s |
| Title, slow 4G | 18.1 s | 15.5 s |
| Every scene in, 4G | with the bar | 5.0 - 5.8 s |
| Every scene in, slow 4G | with the bar | 22 - 23 s here; about 19 s expected live (below) |
| First request for the later part held for ever, 4G | - | title 5.1 s, every scene in 13.7 s (dropped at 8 s, asked again) |

The later part is 1.7 MB (0.56 MB gzipped). The game fetches it and then
imports it, and the import is answered from the browser's cache, which a run
over plain HTTP showed (the import's request served from disk, 0 bytes).
Chromium keeps nothing from a server whose certificate it was told to ignore,
as the Pages stand-in's is, so in these runs the part came down twice: the
"every scene in" times above include a second download that GitHub Pages,
with a real certificate, does not cause.

## Pictures

The same slow 4G load, at the same moments:

| | 5 s | 10 s | 15 s | Title |
| --- | --- | --- | --- | --- |
| Before | ![](before-slow4g-005s.png) | ![](before-slow4g-010s.png) | ![](before-slow4g-015s.png) | ![](before-slow4g-title.png) at 18.5 s |
| After | ![](after-slow4g-005s.png) | ![](after-slow4g-010s.png) | ![](after-slow4g-015s.png) | ![](after-slow4g-title.png) at 15.3 s |

Made with `node tools/playtest/phoneLoad.mjs https://localhost:<port>/escape-from-pallet-town-web/ --network=slow4g --shots=<dir> --port=<CDP port>`
against `vite build` output served by `node tools/playtest/pagesLikeServer.mjs <dist> --port=<port>`;
the NEW GAME pair by a driver that presses Enter the moment the title is up and
photographs the stand-in, then the scene that replaced it.

## What next

The first part is still 3.6 MB because the save (`SaveManager.ts`) reaches
nearly every data file of the game - maps, species, moves, items - and the
title reads the save to offer CONTINUE. Cutting single imports moved almost
nothing; the next real gain is a title that reads a save's summary without
the whole game's data, which is a change to the save, not to the loading.
