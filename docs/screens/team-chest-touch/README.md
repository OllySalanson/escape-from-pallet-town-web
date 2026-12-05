# YOUR TEAM's empty chest on a phone

On a phone, YOUR TEAM's empty chest asked a finger to drag: "Drag one here to
leave it at home." Only a mouse can drag (`ui/menuDrag.ts`). A tap on a
Pokémon that is going leaves it at home, so on touch the line now says "Tap
one to leave it at home." The keyboard and mouse still see the drag line.

- `before.png`: main before the change, a 360x740 Android, a new save opened to YOUR TEAM.
- `after.png`: the same with the change.

Both were made with
`node tools/playtest/phoneTour.mjs <test-mode build url> <dir> --device=narrow`
(`narrow-4-team.png`) against a `VITE_EPTW_TEST_MODE=pixels` build.
