# Mission 2 lands at THE HERON HIDE

Five fresh players, 12 Dec 2026 (usability finding 5). Mission 2's landing was called STEPPING STONES. The river beside it has a row of round posts, and Pat and Rosa walked at them, lost raid time and got a fishing-rod box. Jo and Leo stopped to read the card's long blurb.

The landing is now named for what stands on it: the heron hide, the shed the player lands beside. The card's line says only that, and no longer mentions stones. The landing's id (`greystone-vale-stepping-stones`) is unchanged, so saves that have walked it keep it.

| | Before | After |
|---|---|---|
| 1280x720 | ![before](before-rim-1280x720.png) | ![after](after-rim-1280x720.png) |
| Phone, upright | ![before](before-rim-phone.png) | ![after](after-rim-phone.png) |

`after-landed-1280x720.png` is where the raid lands, the hide on the left.

## How they were made

`node tools/playtest/keyRaid.mjs <url> <dir> --window=1280x720` and `--phone=portrait`, against test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) of `main` and of this branch, each served by `python3 -m http.server`. The rim is `00-the-rim.png`, the landing `01-landed.png`.
