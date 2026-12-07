# The pack's PARTNER card on a phone

On every phone the raid's PACK is a sheet, and the PARTNER card is the narrow column under the squares, 8.3em wide. "CHARMANDER" is 3 CSS pixels wider than the room beside the icon, so it ran past its padding and touched the card's frame. The 2 Dec fresh-player playtest fixed the same overflow down the side of a laptop's window by standing the partner over its name, but only for the side layout.

The card now stands the partner over its name wherever its own width is under 10em: a container query, measured in the card's own text, so it holds at every scale. Stood that way the two are centred, an even margin each side. The wider left margin was a button row's cursor gutter, and this row has no cursor.

| Device | Before | After |
| --- | --- | --- |
| 360x740, 375x667, 390x844, 844x390 | name 60px in a 57px column, touching the frame | stacked, 19px each side |
| 412x915 | name 69px in a 65px column | stacked, 22px each side |
| 1280x800 | stacked (side layout), 5px right of centre | stacked, centred |

`pack-360x740.png` and `pack-844x390.png`: a new save's first raid with CHARMANDER, PACK opened, before on the left and after on the right.

Made against test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`) with a scratch driver: deploy a new save with CHARMANDER, read the landing lines, open PACK, and measure the partner's name against its row on each device.
