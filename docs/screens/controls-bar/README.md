# The controls bar

The game's keys as buttons in the page beside the game (the captain, 25 Nov 2026:
"I really like the six key tiles ... let's do the team front and center, and then that
gives us space to add the settings in as well"). `ui/controlsBar.ts`; where it stands is
`display/controlsBarLayout.ts`; HELP and SETTINGS are `scenes/ControlsScene.ts`.

- `before-yard-1280x800.png` - the harbour with nothing under it.
- `yard-1280x800.png` - under the game: the yard's keys either side of the team (P), SETTINGS and HELP.
- `help-1280x800.png` - HELP: every key, a card for each place it works.
- `raid-1280x800.png` - on a raid: OAK, LOOK, the party, PACK and MAP, the last two dimmed while Oak talks (they do nothing then).
- `yard-beside-1920x960.png`, `settings-beside-1920x960.png` - a window with no height to spare stands the bar in a column beside the game; it never costs the game a zoom step.

Made against a test-mode build with throwaway drivers built on `tools/playtest/browser.mjs`
and `deploy.mjs` (open the harbour, take Squirtle, photograph; deploy and photograph the raid).
- `under-a-menu-1280x800.png` - under a screen with no keys of its own (THE HARBOUR BOUTIQUE): no harbour keys, the team unpressed, SETTINGS and HELP (`menuOverTheGame`).

## Every key keeps its picture and its word

The captain, 28 Nov 2026, of a bar that had gone to bare letters (L O B, the team, X M T) in a
1290-wide window with four in the team: "Please revert this menu bar to the old version". Short of
room, the bar now gives up its gaps, then the SETTINGS and HELP words, then its own pixel a step at a
time (never under two), then crowds the team's icons, and only then takes a second row
(`BAR_FIT_STEPS` in `ui/controlsBar.ts`). A key's word and picture are never dropped.

- `words-before-1290x900-team4.png`, `words-before-1920x1080-team6.png` - before: the keys' words and pictures gone.
- `words-after-800x600-team6.png`, `words-after-1290x900-team4.png`, `words-after-1280x800-team6.png`, `words-after-1920x1080-team6.png` - after.

Made with `node tools/playtest/barFit.mjs <test-mode build url> <out dir> --shots`, which also fails any
window size from 800x600 to 1920x1080 and any team of one to six where a key loses its word or picture
or the bar runs past the game or the window.
