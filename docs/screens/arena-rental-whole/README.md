# THE BATTLE ARENA's rental page stands whole

The Battle Arena's pages stand on a red sunburst, a big circle that hangs past the foot of the screen. The body was `overflow: hidden`, which hides but can still be scrolled. When the rental page put the cursor on a card at the bottom, the browser scrolled the body to it: the page's top went off the screen (the tabs, the heading and half of the Pokémon), and the bottom showed empty sunburst. The body is now `overflow: clip`, which cannot be scrolled. A tight window still scrolls the page on purpose.

- `before-*.png`: `main` at `8d982a751`.
- `after-*.png`: this branch.

All four are `04-three-on-loan.png` from `node tools/playtest/arenaCups.mjs "http://localhost:<port>/?testmode=pixels" <out> --window=<size>`, against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`).
