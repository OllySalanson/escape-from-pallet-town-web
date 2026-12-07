# Missions 1 and 2 in eight words a box

The tutorial rule-keeper pass (`docs/screens/tutorial-rule-keeper-missions/`, rule 5) counted 79 boxes from the rail to THE BOLTHOLE's door, 31 of them over eight words. Eight words is George Fan's line, from his GDC 2012 talk on Plants vs. Zombies. Every box a new save hears there is now eight words or fewer, a speaker's name counted. `src/game/hub/firstHourWords.test.ts` holds them to it.

Two of the 31 were cut by others first: the POLICEMAN's thanks (#1517, now "Well I never - you found it!" and "And somebody left this on your step."). The catch's own box, "Caught it! Now find JOY's MEDICINE BAG - follow the compass.", is cut in its own change after #1520, which took the hunter out of it. The table is the rest.

| Where | Before | After |
|---|---|---|
| Rail | OAK: "There you are! Take a partner off the rail." | OAK: "There you are! Pick a partner." |
| Rail | OAK: "A raid's simple: grab what you can, then find an exit!" | OAK: "Raiding? Grab what you can, get out!" |
| Rail | OAK: "JOY's MEDICINE BAG is in MILLBROOK. Bring it home for her!" | OAK: "Bring JOY's MEDICINE BAG home from MILLBROOK!" |
| Rail | OAK: "That's GREYSTONE VALE down there. Over the rail with you!" | OAK: "GREYSTONE VALE's below. Over the rail!" |
| Landing | OAK: You're in! The compass by the clock points to a PIDGEY. Walk up to it and press SPACE. | OAK: Follow the compass to PIDGEY. Press SPACE! |
| The catch | OAK: Wear it down with FIGHT, then throw a BALL! | OAK: Weaken it with FIGHT, then BALL it! |
| The catch | OAK: It's weak! Throw a BALL now, before it faints! | OAK: Weak enough! BALL it before it faints! |
| Hurt | OAK: CHARMANDER is worn out! Open your PACK (B) and give it a POTION before the next fight. | OAK: CHARMANDER's hurt! PACK (B) has a POTION. |
| BLUE | BLUE: "EEVEE's plenty for you. Stay till time's up and you'll meet SQUIRTLE!" | BLUE: "EEVEE's plenty. SQUIRTLE comes at time's up!" |
| BLUE | BLUE: "What?! I was just warming up... Smell ya later!" | BLUE: "What?! Just warming up... Smell ya later!" |
| The find | OAK: Got it! The bike's on its way to WESTWARD ROAD. Head west! | OAK: The bike's coming to WESTWARD ROAD! |
| The pit | OAK: "See the red? That was him. Caught you up, and lost!" | OAK: "The red's him: caught up, and lost!" |
| Home | OAK: "Let's get CHARMANDER seen to. JOY's just outside - follow me!" | OAK: "Let's get CHARMANDER to JOY. Follow me!" |
| Joy | JOY: "Now, I'll take your Pokémon for a few seconds." | JOY: "I'll take your Pokémon for a moment." |
| Joy | JOY: "Take these LEFTOVERS. A Pokémon holding them heals every turn." | JOY: "Held LEFTOVERS heal a little each turn." |
| Joy | JOY: "Give them to one of your Pokémon in YOUR THINGS (B)." | JOY: "Give them out in YOUR THINGS (B)." |
| Joy's counter | Welcome to the Pokémon Center! Let's get your Pokémon fit to raid again. | Welcome to the Pokémon Center! |
| Oak's walk | OAK: "Now - the POLICEMAN wants a word. This way!" | OAK: "The POLICEMAN wants a word. This way!" |
| Policeman | POLICEMAN: "A MEOWTH has been in and out of THE BOLTHOLE all week!" | POLICEMAN: "A MEOWTH's been robbing THE BOLTHOLE!" |
| Policeman | POLICEMAN: "It took the key to its hoard over in THE CROSSING." | POLICEMAN: "It took the key to THE CROSSING." |
| Oak's walk | OAK: "I'll be up at the rail. Mind that MEOWTH!" | OAK: "To the rail! And mind that MEOWTH!" |
| Rim | OAK: "Take your new catch along too! With two, one faint won't end the raid." | OAK: "Bring two: one faint won't end it!" |
| Landing | OAK: The cloud's off BRIDGE ROAD. The TOLL KEEPER's waving you through! | OAK: The cloud's off BRIDGE ROAD - go through! |
| Landing | OAK: That MEOWTH keeps a hoard over in THE CROSSING. Follow the compass! | OAK: Follow the compass to MEOWTH's hoard! |
| The hoard | The wild MEOWTH is guarding MEOWTH’S HOARD. It won't let you near! | The wild MEOWTH guards MEOWTH’S HOARD! |
| The hoard | With the MEOWTH gone, MEOWTH’S HOARD is open! The BOLTHOLE KEY is right there. | The MEOWTH's gone! The BOLTHOLE KEY's right there. |
| Home | OAK: "The BOLTHOLE KEY! Come on - let's give it back." | OAK: "The BOLTHOLE KEY! Let's give it back." |
| Oak | OAK: "Before you go! My parcel from the Mart is lost in MILLBROOK." | OAK: "Wait! My Mart parcel's lost in MILLBROOK." |

What each cut leaves to the screen:

- The compass now teaches where it is by pointing. SPACE stays in the box, because the overworld names no key when the PIDGEY is faced (`after-facing-the-pidgey.png`).
- The heading home ("Head west!") is the compass's, which turns to the ride the moment the thing is found.
- The TOLL KEEPER still stands at BRIDGE ROAD, waving.

## Pictures

After this change, from a test-mode pixels build at 800x600 with `tools/playtest/ai-player/act`, on a new game:

- `after-rail-raid.png`, `after-rail-mission.png`, `after-rail-over.png`: Oak's three boxes at THE RAID ARENA's rail.
- `after-landing.png`: the first raid's one landing box.
- `after-facing-the-pidgey.png`: the PIDGEY faced, with no key named on the screen.

The before pictures are the rule-keeper report's own (`docs/screens/tutorial-rule-keeper-missions/`): `1-blend-the-rail.png` for the rail and `5-words-the-longest-box.png` for the landing.
