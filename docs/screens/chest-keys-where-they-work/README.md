# THE CHEST's G, L and T, only where they work

On a phone, the touch pad offers a screen's letter keys as its keys line names them. The POKÉMON tab of YOUR THINGS always named `G garden · L lead · T take back`. So a new game's partner, leading and holding nothing, had LEAD and TAKE BACK on the tray, and a tap on either did nothing at all. The same went for GARDEN, LEAD and TAKE BACK with the cursor on a thing to give.

The keys line now names G, L and T only where they would do something to the Pokémon under the cursor, as the card beside it already shows only the keys that do. It is rewritten in place as the cursor moves, as THE MAP's keys line is.

`tray-360x740.png`, a 360x740 phone played by touch:

1. main, a new game's SQUIRTLE: LEAD and TAKE BACK on the tray, doing nothing;
2. this change, the same: GARDEN alone, and LOOK back in its place (LEAD had dimmed it by taking its L);
3. this change, the cursor on the LEFTOVERS to give: none of the three;
4. this change, SQUIRTLE holding the LEFTOVERS: TAKE BACK, which takes them and goes.

Made by a short driver against test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`) with `tools/playtest/phone.mjs`'s `narrow` device. It starts a new game with one LEFTOVERS in the chest, and opens THINGS and then POKÉMON on the tray. It presses DOWN on the pad's d-pad to the LEFTOVERS and OK, taps SQUIRTLE, and presses OK on YES. Then it taps TAKE BACK, reading the tray and the save at each step.
