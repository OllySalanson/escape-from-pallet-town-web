# The rim says who wants what without saying it twice

With a mission in hand, the rim's FOR row says under its ribbon who wants the thing and where it lies. It said "Bill wants BILL'S OLD AMBER brought home from PINE HOLLOW.", naming Bill twice, and named givers a third way: "Policeman wants", "Prof. Oak wants", "Angler wants", beside "For BILL." on the card before it and "the ANGLER" in every line. It now names the giver as every line does (`errandKeeperSaid`) and drops the owner from the thing when it is the giver's own: "BILL wants the OLD AMBER brought home from PINE HOLLOW.", "The POLICEMAN wants the BOLTHOLE KEY ...", "OAK wants the PARCEL ...". The ribbon above keeps the full title.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with a one-off copy of `tools/playtest/menusAudit.mjs --only=hall-rim` that marks the first five missions home (so Bill's is next) and presses Tab to the FOR row, against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
