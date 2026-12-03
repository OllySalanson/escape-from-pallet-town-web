# Three small first-hour fixes

From the first-hour critic's report of 3 Dec 2026 (finding 5, the small ones). Each picture is before (top or left, `main` at 8f17e90) and after (bottom or right), from a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served by `vite preview`) in the playtest Chromium: desktop at 1280x800, the phone as `phone.mjs`'s `portrait` (412x915 at 2.625).

## The first jump says which plate is which

`jump-card-desktop.png`, `jump-card-phone.png`: the plates under the first JUMP IN / NOT YET box were colour alone. Each now has its word under it in its own colour, the words YOUR THINGS already uses for the same colours: SAFE, AT RISK, AT HOME (`PLATE_WORDS` in `hub/firstRaid.ts`, drawn by `ui/kitPlates.ts`). A new save, walked to the rail by `tools/playtest/deploy.mjs` and photographed as the box comes up.

## BLUE says what his Eevee means

`blue-desktop.png`, `blue-phone.png`: BLUE says "CHARMANDER beats that" as he takes his starter off the rail, then catches a newcomer in raid 1 with an Eevee. His second catch line now says why: "You get EEVEE. CHARMANDER's for when time's up!" - his starter leads only his best team, past 0:00, as it always has (`createHunterTrainer`). The catch was set off by hand right after the landing (`WorldScene.catchByPack` on the pack's hunter), so BLUE himself is not on screen: the line is the change.

## Oak says only who is hurt

No picture: after raid 1 Oak said "Let's get BULBASAUR seen to" over a Bulbasaur at full HP. He now names the first Pokémon at base short of HP or with a status, the partner first, and with nobody hurt says "Come and meet JOY. She's just outside - follow me!" (`oakTakesYou` in `base/oakEscort.ts`, held by `oakEscort.test.ts`).

## Looked at and left

- The phone loss line-up's TAKEN stamp over "×1" (`m08-pack-lost.png` in the report): on `main` the stamp sits beside the count once it lands; the report's picture caught it mid-animation.
- BLUE drawn over the player and the crowd round Joy: not reproduced in this pass.
