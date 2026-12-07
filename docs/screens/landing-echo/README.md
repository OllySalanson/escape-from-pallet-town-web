# Two landings on the rim stop saying their own name back

The card at the rim says where a landing puts you. Two of them said the place's name back in other words: "The farmyard at Orchard Terraces, between the orchards, above the terraces down to the sea." and "The strand on Gull Strand, ...". They are now "The farmyard at the top of Orchard Terraces. The pickers are up the trees next door, and the sea is at the bottom of the hill." (from the district's own program: the farmyard at the top, the north orchard's pickers beside it) and "Gull Strand, where the road comes down to the sea and the stone jetty runs out."

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/menusAudit.mjs <url> <dir> --only=hall-rim` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
