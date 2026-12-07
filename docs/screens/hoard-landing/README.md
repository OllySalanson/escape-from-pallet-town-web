# Mission 2 lands on one box: the key, the MEOWTH and the compass

Mission 2 lands at the Stepping Stones in THE CROSSING. Oak said two boxes there: "The cloud's off THE CROSSING!", with the landing's card saying THE CROSSING above it, then "Follow the compass to MEOWTH's hoard!". Now he says one: "OAK: The key's with MEOWTH. Follow the compass!", which is what the raid is for and the way to it. The hoard is out of sight from the stones (it stands in THE WEST BANK), so the compass is still named.

| Before, box 1 of 2 (box 2: "OAK: Follow the compass to MEOWTH's hoard!") | After, the one box |
|---|---|
| ![](before.png) | ![](after.png) |

Taken by `tools/playtest/keyRaid.mjs`, which plays mission 2 end to end, against `VITE_EPTW_TEST_MODE=pixels` builds of the first-session critic's landing change (#1623, since merged to main; before) and of this change (after). Every one of its checks passed both times. Its check on Oak's word moved with the line: it now asks for one box naming the key, the MEOWTH and the compass.
