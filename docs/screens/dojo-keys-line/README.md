# THE BATTLE ARENA's class list keeps ESC back

At 1920x1080 the class bouts' list stands in a side panel. Its keys line, `ARROWS move · ENTER choose who to fight · ESC back`, was longer than the panel, so it ended at `ESC ...` and the screen never said what ESC does. The line now says the OK word and what it does in one word, as the keys rule asks (`docs/agents/ui-and-screens.md`): `ARROWS move · ENTER fight · ESC back`.

- `before-1920x1080.png`: `main` at `0aeda023f`.
- `after-1920x1080.png`: this branch.

Both are `05-great-ball-counter.png` from `node tools/playtest/dojoClasses.mjs "http://localhost:<port>/?testmode=pixels" <out> --window=1920x1080` (with #1254's spelling fix), against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`).
