# YOUR TEAM's LEAD, only where it leads

On a phone, the touch pad offers a screen's letter keys as its keys line names them. YOUR TEAM's keys line always named `L lead`. So a new game's one Pokémon, which already leads, had a LEAD key on the tray that did nothing when tapped. The same went for the lead of any team.

This had been fixed once (#838, 25 Nov 2026), by writing a line without L for the Pokémon under the cursor. When the keys line became a line of its own under the help (#893), that fix went on writing to the help line, and the keys line the pad reads kept L for everybody.

Now YOUR TEAM rewrites its keys line in place, as THE MAP does (`nameKeys`): with `L lead` on a Pokémon that L would put in front, and without it on the lead and off any Pokémon. The line without L ends `ESC back` as every keys line does, where the old one said `P close`.

`lead-on-the-tray-360x740.png`, a 360x740 phone played by touch:

1. main, a new game's SQUIRTLE: LEAD on the tray, doing nothing;
2. this change, the same: no LEAD, and LOOK back in its place (LEAD had dimmed it by taking its L; under a screen, LOOK puts the screen away, as every standing key does);
3. this change, a PIDGEY in the chest with the cursor on it: LEAD;
4. LEAD tapped: PIDGEY leads, and with the cursor on the lead LEAD goes again.

Made by a short driver against test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`) with `tools/playtest/phone.mjs`'s `narrow` device. It starts a new game, opens TEAM on the tray and reads the tray. Then it adds a PIDGEY to the save's chest, opens TEAM again, presses RIGHT on the pad's d-pad and taps LEAD.
