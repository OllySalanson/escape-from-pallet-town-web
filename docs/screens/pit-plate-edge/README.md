# The pit's plates stand in from the screen's edge

At the hall's rail, the pit names what is under the eye on small plates: the
way in the player is aimed at (gold) and the mark the last raid left (green
for a way out, red where one fell). A plate slides along to stay whole when
its mark is near an edge of the screen, and it used to slide right up to the
edge: on a 390x844 phone, the second look down put the last raid's green OUT
BY WESTWARD ROAD plate flush with the screen's left edge, its border on the
screen's own and reading as cut (the first session's look, 9 Dec 2026).

Now a plate stands four game pixels in from the screen's left and top edges,
as the place's own sign stands in from its corner (`placeNameSign.ts`), and
fourteen from the right as before, clear of the FEEDBACK tab
(`namePlatePlace` in `src/game/base/arenaHall.ts`, held by
`arenaHall.test.ts`).

## Pictures

- `before-after-corner.png` - the top-left of the pit at the rail, `main`
  above. This run got out with BLUE close behind, so its plate says so; the
  plate's seat is what changed.
- `before-after-phone.png` - the whole screen, `main` on the left.

## How they were made

`tools/playtest/firstRaid.mjs --phone=iphone --dpr=2 --shots --catch --home
--again` on test-mode pixels builds (`VITE_EPTW_TEST_MODE=pixels vite build
--base=/`) of `main` (`6e256eaf4`) and of this branch, frame
`again-at-the-rail`.
