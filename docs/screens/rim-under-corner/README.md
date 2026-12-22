# The Raid Arena rim's card stands under SETTINGS and HELP

In a window with no margin beside the game (1024x768, 1280x960), SETTINGS and
HELP stand over the game's top-right corner. Every menu covers them with its
title bar, and the raid's clock already stands below them. The rim's card is
docked down the right with no title bar, though, and the two buttons stuck out
11 pixels over its top edge, cut in half.

Now the card starts under them (`--corner-taken`, set by `cornerReserve.ts`).
Where the buttons have a margin of their own (1280x720), nothing moves.

Since 9 Dec 2026 the card stands under them by `--corner-inset-top`, in the
menu layer's own CSS pixels: counted in the menus' pixel, which is not the
game's, its top line ran through both buttons again (`docs/screens/rim-corner-clear/`).

- `before-1024x768.png`, `after-1024x768.png`: the corner.
- `after-1024x768-whole.png`: the whole screen.

Made with `node tools/playtest/menusAudit.mjs <test-mode build url> <out> --window=1024x768 --only=hall-rim --veteran --fit`,
and the same at 1280x960 and 1280x720 (0 things outside their screen at each).
