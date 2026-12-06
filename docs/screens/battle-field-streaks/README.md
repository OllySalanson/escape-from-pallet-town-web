# The deep field on a tall phone has no stripes

The missions tester's phone pass, 6 Dec 2026. #1350 deepened a battle on a phone held upright by
painting more rows of field between the two platforms (`deepenedBackdrop` in
`src/game/scenes/battleBackdrop.ts`), and it made those rows by drawing each of the art's rows
several times, one straight under the other. The grass art has the odd stray darker or lighter
pixel in each row, and a row laid under itself four times turned each one into a tall vertical
stripe: the first wild fight's field was combed with streaks.

Now a row drawn again is the same row slid along itself and wrapped round, by a different amount
for each copy and each row of the art, so no stray pixel ever lies on the one above it. The field
keeps the art's colours row for row, in the order they were painted; the specks read as the
art's own short dashes again. The first copy of each row is still the art's row exactly, so a
battle that is not deepened (landscape, desktop) is unchanged to the pixel.

| Before (`main`) | After |
| --- | --- |
| ![](before-wild.png) | ![](after-wild.png) |

A double battle deepens the field behind both pairs (`FIELD_BEHIND`, #1389) through the same
code, and is clean too:

![](after-double.png)

## How it was made

A throwaway driver on a `VITE_EPTW_TEST_MODE=pixels` build, on `DEVICES.portrait` (412x915) from
`tools/playtest/phone.mjs`: `deploy` with BULBASAUR, then a wild RATTATA put in front of it with
`transitionToBattle`, photographed at the commands. The double is the same with `--team=pidgey:9`
and a trainer from the map put into a double with two in his party. The "before" is the same
driver against a build of `main`'s `battleBackdrop.ts`.
