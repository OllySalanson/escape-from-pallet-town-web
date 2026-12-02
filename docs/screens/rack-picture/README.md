# A Poké Ball packed at the rack, and nothing in the pack

The captain at THE RAID ARENA's rack (25 Nov 2026), home from a raid: the rack said one Poké Ball was in the pack, and the pack's squares showed nothing until he took the ball out and put it back.

The ball was packed - the pack said 1/18 and the raid would have carried it. Its picture had not downloaded. A browser that fails to download an `<img>` never asks for it again, so the square stays blank for as long as that screen stands; taking the ball out and putting it back drew the square afresh, and the new `<img>` asked again. Holding every menu picture from boot (`ui/menuPictures.ts`, 26 Nov) is no answer to a line that was down as the game booted, because the held copy failed too.

Now every menu picture that fails is asked for again - after 1s, 2s, 4s, then every 8s while it is on screen, and at once when the browser says it is back online (`askAgainForFailedPictures` in `src/game/ui/menuPictures.ts`, installed by `BootScene`) - and the held copy is asked again with it.

| before (main, 399ec5bf) | after |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the same rack: a save whose last raid's pack held one Poké Ball, with `assets/icons/poke-ball.png` refused by the server from the game's boot until YOUR THINGS was open at the rack, then served again, and nothing pressed for up to eight seconds. Before, the square is still empty (headless Chromium draws its broken-picture mark; a browser drawing an `<img alt="">` draws nothing at all), and the ball comes only the captain's way, out and back in:

![](before-out-and-back.png)

Made with `tools/playtest/rackPicture.mjs` against test-mode builds of `main` (`--before`) and of this change:

    VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <build>
    node tools/playtest/rackPicture.mjs <build> <out> [--drop=poke-ball] [--before]
