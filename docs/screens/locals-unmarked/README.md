# Nothing marks a local

Olly, 1 Dec 2026: "You can use the exclamation mark if it's actually warranted, but it's just like with the guys that reveal the map, they shouldn't have the exclamation mark or any indication that they're the people you unlock to the map because it's a fun reward going around and chatting to everyone and then finding someone who actually does something."

The vale's locals are the people whose tale puts their square on THE MAP (`src/game/world/locals.ts`, `docs/agents/greystone-vale.md`). Until now an unheard one wore the harbour's "!" (`WorldScene.markUnheardLocal`), so the one worth talking to was pointed out from across the square. Now nothing marks them: no "!", and no bubble, glow or marker either. They stand among the townsfolk, and the player finds them by chatting to everybody.

| | |
|---|---|
| `before-auntie-mab.png` | Before, on `main` at `cfcc3f3b`: AUNTIE MAB in Mill Square, a new save's first raid, with a "!" over her head. |
| `after-auntie-mab.png` | After: the same square and the same moment, and she is one of the people about it. |
| `after-the-tale.png` | Her tale heard to the end: MILLBROOK is on THE MAP, as before. |

## How they were made

`node tools/playtest/localTale.mjs <test-mode build url> <dir> --port=<cdp>` on a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`) of each: `main`'s own copy of the driver against `main`, this branch's against this branch, each on an origin with nothing stored (the browser keeps a page's save between runs on the same one). Its shots `1-local-marked` (before) and `1-local` and `3-after-tale` (after).
