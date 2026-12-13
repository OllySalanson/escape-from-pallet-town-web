# NAN BIRCH steps aside, and the gap by MILLBROOK's tree is yours

Pat, in the 12 Dec 2026 usability test: walking across MILLBROOK green to JOY's
bag, the player was held against the green's tree. NAN BIRCH stands in the one
gap between the tree and the bench, and she never moved: walked into, she only
said "Sit down a minute, love." The way round is up and over the tree, fourteen
steps for two.

Now her beat has the tree's foot in it. Walked into, she steps aside onto it, as
the vale's other townsfolk with a beat already do (`giveWay` in
`src/game/world/npcIdle.ts`), and the player walks on down through the gap.

Each picture is a new save's first raid (night, MILLBROOK), the player stood just
above her on the gap's top tile, holding DOWN.

- `before-window-pushing.png`, `before-window-held-down.png`: `main` at
  8eca54b40, a 1280x720 window. Three seconds of DOWN later the player has not
  moved and nor has she.
- `after-window-pushing.png`, `after-window-held-down.png`: this change. She
  steps left onto the tree's foot and the player is through.
- `before-portrait-*.png`, `after-portrait-*.png`: the same on a phone held
  upright (412x915 at 2.625).

Made with `tools/playtest/townspersonGivesWay.mjs <build url> <out dir>
[--device=window|portrait]` against a
`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` build served by
`vite preview`. It prints PASS once the player is below her tile, FAIL if three
seconds of DOWN leave them above it.
