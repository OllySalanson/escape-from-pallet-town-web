# The battle's panel is a framed window, the field round it

Every fight's words, commands and lists stand in one panel along the bottom.
Since the cynic's teardown (28 Nov 2026) it was drawn past every screen's
edges so that it spanned the screen, and so only its top line ever showed: a
flat white slab under a field where everything else - the HP plates, the
overworld's box, every menu - is a window with a frame (the first session's
look, 9 Dec 2026).

Now the panel is the dialogue box's own frame on all four sides, a few pixels
in from the screen's left, right and foot at every size (`battlePanelFrame` and
`PANEL_EDGE` in `src/game/scenes/battlePresentation.ts`), and the field runs on
to the edges above it and round it: the grass art is carried down under the
panel as one green (`BACKDROP_FOOT` in `battleBackdrop.ts`), as its sky is
carried up as one blue, so what shows round the frame is field, not the dark
under the art. The frame is drawn again when a phone turns mid-fight
(`redrawPanelFrames`, `DialogBox.setFrame`), and the party screen's dim lies
under the frame and over the field round it. Everything in the panel is still
laid out on `BATTLE_PANEL`, and its lowest line stands inside the frame's
line on every screen, the shortest included (`battlePresentation.test.ts`).

## Pictures

- `before-after-desktop.png` - the move list at 1280x720, before on the left.
- `before-after-dialogue.png` - Oak's line in the first fight, the same.
- `before-after-phone.png` - the move list on a 390x844 phone, the game's part
  of the screen.
- `before-after-corner.png` - the panel's lower left corner at 1280x720, 2x.
- `before-after-party.png` - choosing a Pokémon in a fight: the field dimmed
  round the panel too, the panel standing on it.

## How they were made

`tools/playtest/firstRaid.mjs --shots --catch` (`--window=1280x720`, and
`--phone=iphone --dpr=2`) on test-mode pixels builds (`VITE_EPTW_TEST_MODE=pixels
vite build --base=/`) of `main` and of this branch: frames `29`/`30` (the
moves) and `28`/`29` (the lesson). `tools/playtest/battleField.mjs <build>
<out> --windows=800x600,1213x869,1280x800,1920x1080,390x844` checks every
window: the frame stands two to eight game pixels from each edge, its paper
fills it to its line, and the field - not paper, not the dark - shows round it.
The party pictures are that driver's fight with the cursor taken right twice to
POKéMON and OK, a scratch copy of it, at 1280x720 on both builds.
