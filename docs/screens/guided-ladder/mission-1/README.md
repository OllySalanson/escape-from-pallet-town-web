# Mission 1: Joy's MEDICINE BAG, guided

Before: after the first catch Oak said "Now get PIDGEY out by WESTWARD ROAD", the
compass went green to the way out (or gold to the money), and the bag, if it was
laid at all, lay anywhere in MILLBROOK. A newcomer walked home without it.

After, on a new save's first raid:

1. `1-compass-to-the-bag.png` - after the catch Oak says "Now for Joy's MEDICINE BAG - the
   compass points to it", and the compass is gold with the bag beside it. The bag lies
   25 to 45 steps from the landing, out of the tall grass.
2. `2-the-ride-waits.png` - WESTWARD ROAD's bike waits, shut, until the bag is in the pack.
3. `3-not-without-the-bag.png` - stepping on it: "OAK: Not without Joy's MEDICINE BAG!"
4. `4-compass-home.png` - the bag picked up ("Found Medicine bag! OAK: Got it! The bike's
   coming - WESTWARD ROAD, west!"): the compass turns green, with the bike beside it.

At a minute left without the bag Oak calls the ride in anyway ("Leave it - get home safe!").

Made with a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, served by `vite preview`) and

    node tools/playtest/firstRaid.mjs <url> <out> --catch --shots --try-the-ride
