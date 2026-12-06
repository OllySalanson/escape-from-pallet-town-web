# A battle on a tall screen: a deep field and thumb-sized buttons

The missions tester's phone pass, 6 Dec 2026: on a phone held upright a fight was "two-thirds plain
sky" - the battle is composed 320x240, a 412x915 phone gives it 360x464, and all of the difference
was a blue band over a field squeezed into the bottom third. The move list was small type in a
64-pixel strip. Firstmate picked the deep field (option A) and asked for thumb-sized moves.

Now a tall screen's spare height goes three ways (`battleDepth` in
`src/game/scenes/battlePresentation.ts`):

- the panel grows by up to 56 pixels, and every command and move is a button on an even grid
  across it - 40 pixels deep for a move, 56 for a command, the one under the cursor gold;
- the foe's side - its platform, its picture and its plate - stands up to 88 pixels further back,
  with the field's own bands drawn deeper between the two platforms (`deepenedBackdrop` in
  `battleBackdrop.ts`), so there is real ground between the two Pokemon;
- what is left is sky, never less than 24 pixels.

A screen no taller than a landscape one is drawn exactly as before, and a phone turned mid-fight
flattens or deepens the field and re-seats the foe's side.

| | Before | After |
| --- | --- | --- |
| 360x740, commands | ![](before-360x740-main.png) | ![](after-360x740-main.png) |
| 360x740, moves | ![](before-360x740-moves.png) | ![](after-360x740-moves.png) |
| 412x915, commands | ![](before-412x915-main.png) | ![](after-412x915-main.png) |
| 412x915, moves | ![](before-412x915-moves.png) | ![](after-412x915-moves.png) |

Also after: the bag (`after-360x740-items.png`), the party over a field dimmed to the top of
the sky (`after-360x740-party.png` - the dimming used to stop part way up a tall screen), and the
same fight turned on its side mid-fight, flat again (`after-740x360-turned-mid-fight.png`).

`after-clip-412x915.webm`: FIGHT and TACKLE tapped with a finger on a 412x915 phone, the hit
landing on the foe where it now stands.

Made against a `VITE_EPTW_TEST_MODE=pixels` build served by `vite preview`, with a throwaway
driver that deploys a level-9 Bulbasaur through `tools/playtest/deploy.mjs` on a phone emulated
by `tools/playtest/phone.mjs` (`DEVICES.narrow`, `DEVICES.portrait`), starts a wild Rattata with
`WorldScene.transitionToBattle` and photographs it; the clip is its screenshots at three a second,
taps by `touchTap`.
