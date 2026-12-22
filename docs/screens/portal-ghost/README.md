# The hall's pit marks go while the portal stands over it

Home from a raid that lifted the portal's cloud, the portal stands over the
Raid Arena's rail and rolls the cloud back off the vale, the hall dimmed to
almost nothing round it. The portal draws the pit's marks itself - the raid's
trail, its flag, the way in's light - and the hall's own pit, under the
dimming, drew them too. They are the brightest things in the hall, so they
stood through it: a second, smaller trail, flag and light on the dark stands
off the portal's side (a 390x844 phone home from THE BOLTHOLE KEY, the first
session's look, 9 Dec 2026). The player at the rail was already hidden under
the portal, and the mark's name plate before that (7 Dec).

Now the hall's pit draws none of its marks while the portal covers the rail
(`ArenaView.coveredByThePortal`, asked by `BaseScene.keepThePortal` beside the
player's own; `arenaViewPortal.test.ts`).

## Pictures

- `before-after.png` - the vale open after the cloud has rolled back, `main`
  on the left: the faint trail and flag above the portal's left shoulder.
- `before-after-stands-brightened.png` - the stands above the portal, made
  brighter so the ghost can be seen at a glance, `main` above. What is left
  below is the hall pit's own floor, dimmed with the rest of the hall as the
  portal means it to be: dark on dark, it cannot be seen at the screen's own
  brightness, where the gold trail, the green flag and the light could.

## How they were made

`tools/playtest/keyRaid.mjs --phone=iphone` on test-mode pixels builds
(`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of `main` (`dd740df2a`)
and of this branch, frame `the-vale-open`.
