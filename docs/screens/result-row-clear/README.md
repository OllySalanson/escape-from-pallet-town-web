# The row under the result's band stands clear of it

A raid that got out opens on its stage: the deed, then the line-up on a dark
band across the place, then a row of what came home - the money, what is in
the chest now and the clock. The band reaches ten units over the line-up and
the line-up stands twelve under the deed, so the band's top has always stood
two units clear of the words over it. Its foot reaches eight units under the
line-up, but the stage's rows are six apart, so the row under it began inside
the band: at 1280x720 the chest's board stood on the band's edge, flush with
it, and on a phone the band's edge ran across the board's top (the first
session's look, 9 Dec 2026).

Now the row under the band stands two units clear of its foot, as the deed
stands clear of its top, at either gap the stage keeps (`.moment-stats` in
`src/style.css`; `defeatScreen.test.ts` holds both edges at both gaps).

## Pictures

- `before-after-desktop.png` - a fresh save's first raid home with JOY's
  MEDICINE BAG and a PIDGEY at 1280x720: `main` on the left.
- `before-after-row.png` - the band's foot and the row under it, 2x.
- `before-after-phone.png` - the same on a 390x844 phone, the game's part of
  the screen.
- `before-after-phone-row.png` - the phone's band foot and row, at the
  phone's own pixels.

The two runs picked up different things on the way, so the money plate is
only in the picture of `main`.

## How they were made

`tools/playtest/firstRaid.mjs --shots --catch` (`--window=1280x720`, and
`--phone=iphone --dpr=2`) on test-mode pixels builds
(`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of `main` (`6e256eaf4`)
and of this branch, frame `the-result-settled`.
