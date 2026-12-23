# Every mission comes down somewhere else

Nine players were filmed on their way up the missions. They jumped forty-eight times, and came down on two squares. There are six.

By the eighth mission it felt like the same raid. So each mission has a landing of its own now, and no two in a row are the same. You do nothing for it: the pit is open over it when you walk up, with the arrows there for anybody who wants another way in.

![Where missions 3 to 14 come down, before and after](all.png)

| Mission | Thing | Comes down at |
| --- | --- | --- |
| 3 | OAK'S PARCEL | Millbrook |
| 4 | BROCK'S CRATE | Moor Top |
| 5 | TACKLE BOX | Heron Hide |
| 6 | OLD AMBER | The Quarry |
| 7 | PATTERN BOOK | Millbrook |
| 8 | WATERING CAN | The Strand |
| 9 | LIBRARY BOOK | Farmhouse |
| 10 | FEED SACK | Heron Hide |
| 11 | SHIP'S BELL | Farmhouse |
| 12 | CHAMPION BELT | Millbrook |
| 13 | COIN CASE | The Strand |
| 14 | SUN HAT | The Quarry |

Once you have come down on one it is yours to use again.

On a phone, missions 4, 8 and 14, before and after each:

![Three missions on a phone, before and after](phone.png)

## How this was made

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/missionLandings.mjs <build url> <out>
