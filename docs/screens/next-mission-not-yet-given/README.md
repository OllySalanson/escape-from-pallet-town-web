# A mission is named once its keeper has given it

A brand-new save played through mission 1 at 1200x768, as a first-hour critic would.

Before, the result screen home with JOY'S MEDICINE BAG had a NEXT MISSION slip pinned under it. It said "THE BOLTHOLE KEY. For the POLICEMAN. Jump in at the RAID ARENA." But the player had not met the POLICEMAN yet. ENTER then took them to the rail, where Oak led them away from it, down to JOY and on to the POLICEMAN. He said what he wanted, and MISSION 2's ribbon was stamped down on the screen. His line and his ribbon had been given away two minutes earlier, and the jump the slip asked for was one Oak walked them away from. Home from mission 2, the slip did the same with OAK'S PARCEL, which Oak gives at THE BOLTHOLE's door.

Now a mission is named on the slip only once its keeper has given it. Home with a mission's thing, the slip is left off: the haul, the clock and the two buttons stand on the stage, and the walk after is the next thing. A raid home without the thing still gets the slip for the mission in hand, as before.

- `before.png` (`main` at eb52df29b): home with JOY'S MEDICINE BAG, the slip naming THE BOLTHOLE KEY and the POLICEMAN.
- `after.png` (this branch): the same moment from a new save, no slip.

Both come from `node tools/playtest/firstRaid.mjs <pixels test-mode build> <out> --shots --catch`, picture `the-result-settled`. That picture is now taken whether or not a slip comes up, once the haul has stowed.
