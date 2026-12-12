# Each hunter catches you in their own words

The captain asked for BLUE's catch on 29 Oct 2026: "whatever you found loser it's mine". Every hunter after him then said the same sentence with its words moved round, so a newcomer heard one line in six mouths, raid after raid:

| Hunter | Before | After |
|---|---|---|
| BLUE | Whatever you found, loser, it's mine! | (his, kept) |
| LORELEI | Whatever you found out here is mine now. Hand it over. | A full pack. I'll take that. |
| BRUNO | That loot you found? It's mine now! Hoo hah! | Hoo hah! That loot is mine! |
| AGATHA | Hehehe! All that loot you found, child? I'll take it. | Hehehe! Is that pack for me? How kind! |
| LANCE | What you found belongs to a dragon tamer now. It's mine. | Every dragon keeps a hoard. Yours will do. |
| GIOVANNI | Everything you found out here is mine now. TEAM ROCKET collects. | Fwahahaha! TEAM ROCKET collects. Empty the pack. |

Each still gloats about the pack, and each catch's second line, the one borrowed from FireRed ("frozen solid", "superior power", "that old duff", "Dragons are mythical"), is unchanged. LORELEI is cold and curt, BRUNO shouts his cry first, AGATHA is sweet in the way a witch is, LANCE talks dragons, and GIOVANNI laughs FireRed's own "Fwahahaha!". `world/hunters.test.ts` now holds that no two first lines share two words running, which every old line failed on "you found".

LORELEI hunts a new save's second raid (mission 2, THE BOLTHOLE KEY) and BRUNO its third, so theirs are the pictures:

| Before | After |
|---|---|
| ![](before-lorelei.png) | ![](after-lorelei.png) |
| ![](before-bruno.png) | ![](after-bruno.png) |

Taken with a scratch driver against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after): a mission-2 save deployed as `tools/playtest/keyRaid.mjs` deploys it, the landing district's hunter put out on the map and stood beside the player as that rival, and the real catch played (`WorldScene.catchByPack`), photographed on its first line.
