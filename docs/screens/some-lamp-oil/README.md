# Some LAMP OIL, not a LAMP OIL

Lamp oil is never one of, as surf water is not, but the article helper only knew ground: the first raid's first find said "You found a LAMP OIL!" It now says "You found some LAMP OIL!", and so does every line that names one (`withArticle`, `ui/article.ts`). Counts keep the catalogue's own plural ("2 Lamp Oils").

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/raid.mjs <url> --stepped --pixels --window=pixel --seed=7 --missions=14 --raids=15 --skip-contract --grab=lamp-oil --said --shot-dialogs --shot=<dir>/raid.png` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
