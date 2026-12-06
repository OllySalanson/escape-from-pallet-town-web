# What SPACE does in a raid is on the controls bar again

A raid's map names no key, as FireRed's overworld names none. What SPACE does
on the tile faced (`WorldScene.hintHere`: `[SPACE] MEOWTH'S HOARD`, `[SPACE]
FIGHT MEOWTH Lv 3`) is offered on the controls bar beside the game instead.
But the bar reads its keys the way the touch pad does (`shortcutsInHint`),
which leaves SPACE out because the pad's OK button is SPACE. So on desktop the
bar showed OAK, LOOK, TEAM, PACK and MAP, and SPACE's action was shown nowhere.

Now the raid adds the moment's SPACE as a key only the bar draws
(`spaceInHint`, `barOnly`): a SPACE keycap and its words, which a click
presses. The touch pad leaves it out as before.

- `before-1280x800.png`, `after-1280x800.png`, and the bar alone in
  `before-bar.png` and `after-bar.png`.

Made at 1280x800 against a test-mode build. A probe built from
`tools/playtest/dialogWidow.mjs` deploys into the vale and sets the scene's
`hintHere` to return `[SPACE] VILLAGE PUMP`, the line `spaceHint` writes for
a landmark faced. Getting a player to face one by keys was slow to script,
and the picture is about the bar, not the walk. The same probe on a phone
held sideways reads the touch tray: OAK, LOOK, PACK, TEAM and MAP, with no SPACE.
