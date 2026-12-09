# A raid after dark looks like the night its clock says

A raid deployed after nine was drawn in full daylight, with `NIGHT 4:59` on
the clock chip the only sign of it (the first session's look, 9 Dec 2026):
bright grass and white paving round a chip saying it was the middle of the
night, while THE HARBOUR the player had just left was deep blue with its
windows lit.

Now the vale wears THE HARBOUR's own night (`src/game/world/raidNight.ts`,
`raidNightView.ts`). The harbour's wash for the hour the raid deployed at
(`washFor` in `base/harbourLight.ts`: warm at dusk, deep blue at night) lies
over the map's tiles and under everything the raid says: a trainer's watched
lane, the finds, gleams and exits, the captions and the people. Crowns, the
portal's cloud and a lid take the same wash through their own art. From dusk
the windows of the buildings somebody is in light, found in the art by the
harbour's own rule, each building's lights painted once and kept for the next
raid. In a room beside the map the night is outside.

FireRed's three-pane window - the vale's terraced houses, and THE BOUTIQUE in
the harbour - lit nowhere: each pane is too narrow to be a window alone, and
on the terraced house the door's glass and the pale step under it took in its
first pane. A row of such panes is now one window that lights pane by pane,
with its bars left dark (`base/litWindows.ts`). Run old against new over every
building the harbour and the vale light (946 of them), those six are the only
change.

## Pictures

- `before-after-desktop.png` - a fresh save's first raid landing in MILL
  SQUARE at 23:00, 1280x720: `main` on the left, this branch on the right.
- `before-after-window.png` - the terraced house beside it, 3x.
- `before-after-phone.png` - the same landing on a 390x844 phone.
- `after-dusk.png` - the same landing at 19:00: the harbour's warm dusk.
- `after-cloud.png` - the portal's cloud at night (a save with one mission
  home, landing at STEPPING STONES, the camera taken east to the cloud).
- `before-after-boutique.png` - THE BOUTIQUE at 23:00, 2x: its three-pane
  window lit.

## How they were made

Test-mode pixels builds (`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of
`main` (`16791427d`) and of this branch. The raid pictures: `deploy()` from
`tools/playtest/deploy.mjs` on a fresh save, the page's time zone set to make
it 23:00 or 19:00 as `raid.mjs --clock=night|dusk` does, and the screen taken
six seconds after landing (`raid.mjs --clock=night --shot=<file>` takes the
same landing as `<file>-world.png`); the cloud picture adds `missions: 1` and
centres the camera on tile 190,170. The phone is `phone.mjs`'s `iphone` at a
pixel ratio of 1. THE BOUTIQUE is `tools/playtest/harbourTour.mjs --clock=night`,
`outside-boutique.png`.
