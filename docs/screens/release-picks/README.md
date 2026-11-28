# Release picks: EXPLORE, and the vale's ending

Two of the captain's calls before the first friends get the link (28 Nov 2026).

## PLAYTEST is EXPLORE

- `before-title-playtest.png`: the title as it was (copied from `docs/screens/title-dusk/after-fresh-3x.png`). PLAYTEST beside MAKE A MAP read like a developer tool to a stranger.
- `after-title-explore.png`: the same button is EXPLORE, and the line under it says NO STAKES · YOUR SAVED GAME IS UNTOUCHED. Inside the run, the clock chip says EXPLORER, the board on the lawn is the EXPLORER BOARD and its screens are headed "Explorer run". Code names and the explorer save's key are unchanged, so no save moves.

## Every gym beaten: the yard celebrates, once

Before this there was no picture to take: after the second badge the yard was the yard (`after-reload-quiet-yard.png` is what it looks like with the moment already seen).

- `after-cheer-1-badges-rise.png`: stepping out into THE HARBOUR's yard with MISTY and KOGA beaten, the two badges rise out of the player and hang over their head.
- `after-cheer-2/3/4-*.png`: three fireworks go up over the yard, in the Cascade blue, the Soul pink and gold.
- `after-cheer-5-oak.png`, `after-cheer-6-oak-next.png`: Oak on the radio, one line of his own ("every gym in the vale, beaten! The whole harbour saw that."), then the next thing to chase - the same line the result card names.
- `after-cheer-7-walking-on.png`: his box put away, the badges come down and the player walks on.
- `after-reload-quiet-yard.png`: reloaded and back in the yard, nothing plays again.

Made with `tools/playtest/everyGymBeaten.mjs` against a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`, served under `/escape-from-pallet-town-web/`) at `?testmode=pixels`, stepping a paused loop. The driver also checks that the moment is written down as heard the moment it starts, that keys pressed during it do not walk the player off, and that the player can walk once Oak's box is put away.
