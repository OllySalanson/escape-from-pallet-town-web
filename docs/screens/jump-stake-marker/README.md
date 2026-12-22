# The jump's stake card stands alone in the hole

*Before 22 Dec 2026. The jump is now watched from over the player's shoulder
([over-the-shoulder](../over-the-shoulder/README.md)), where every mark on the
vale goes as the leap starts, so none is left up among the stamps.*

On the rail, before the hop, what would be lost stamps across the portal's
hole under AT RISK and what would not under SAFE (`base/heldBreath.ts`). The
mark round the chosen way in - four corner brackets round the way in's yellow
light - stayed on the pit floor under it, and the card's rows fall where they
fall: on a desktop the mark stood just left of SAFE and read as SAFE's own
picture, a bracketed dot before the word; on a phone it sat under the partner's
icon (the first session's look, 9 Dec 2026).

Decided A: while the card is up the mark steps back, and it comes back as the
card goes. The way in is chosen by then; the card is the stake, the mark is
where you land, and both at once mixed them. `BaseScene.markStepsBack` switches
`stakeShown` on the portal's view and the hall's (`ArenaPortalView`,
`ArenaView`) from the breath's own clock, a line up or none; the chosen way
in's light goes with its mark, being the mark's middle, and every other way
in's light stays. `scenes/jumpStakeMark.test.ts` played the real breath on a
stand-in scene at 16ms and 100ms frames: the mark is stepped back exactly
while a line is up, and back when the card goes; on `main`'s scene it fails at the
first line.

## Pictures

- `before-after-desktop.png` - the card at 1280x720, before on the left.
- `before-after-phone.png` - the card on a 390x844 phone, before on the left.

## How they were made

`tools/playtest/firstRaid.mjs --shots` (`--window=1280x720`, and
`--phone=iphone --dpr=2`) on test-mode pixels builds (`VITE_EPTW_TEST_MODE=pixels
vite build --base=/`) of `main` and of this branch: frame `14-jump-breath`
on the desktop, `15-jump-breath` on the phone.
