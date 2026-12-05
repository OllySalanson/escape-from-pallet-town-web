# YOUR THINGS shows the whole chest at 1920x1080

At 1920x1080 every menu is 532 game pixels wide (one text size, at 3x), which counts as `narrow` rather than `tight`. YOUR THINGS kept its usual arrangement there: the chest beside the team, the pack and the locker. That needs about 570 pixels. The chest does not scroll sideways, so it showed six and a half of its eight columns. The coil was cut in half with its ×2 off the edge, and a third item, the ×3 in the last column, could not be seen at all.

The screen now measures, as it is laid out, whether the chest's eight columns fit beside the others (`chestIsSqueezed` in `ui/thingsView.ts`). Where they would not, it takes the small window's arrangement (`data-chest-squeezed`): the locker beside the team, the chest beside the pack. The squares keep their full size. It measures with the flag off every time, so a choice never depends on the one before. 1366x768 and 800x600 measure as before and do not change.

1920x1080, main on top and this branch below:

![](1920x1080.png)

Full size: `1920x1080-before.png`, `1920x1080-after.png`.

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch, through `tools/playtest/menusAudit.mjs --only=your-things --fit`, at 1920x1080, 1366x768 and 800x600. `--fit` found nothing outside the screen at any of them.
