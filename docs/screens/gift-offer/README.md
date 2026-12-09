# The rail asks after a Pokémon received that has never raided

**When** the player looks down from the rim with a new Pokémon at home, **the player sees** it offered by name over the picture of what the raid would keep SAFE and put AT RISK, **and takes it along, or leaves it, knowing it is there**.

## The problem

The rail asked once per save, and only when a lone Pokémon was going over with a fit one at base (`hub/benchOffer.ts`). That question went on PIDGEY before mission 5. Bill's EEVEE, mission 6's reward, then waited in THE CHEST through every raid after, and nothing at the rim named it: the card goes straight to LAND, FOR and SKY. In the mid-game look (missions 6 to 10 in one sitting from an after-mission-5 save, 9 Dec 2026), EEVEE never went on a raid.

## The change

The rail asks once for each fit Pokémon at base that has never raided and never been asked about, the strongest first, while the team has room (six), with the same SAFE / AT RISK / AT HOME plates as the PIDGEY offer. Oak's "Bring two" is said only to a lone Pokémon; beside a team it is only the question. `RaidProgress.benchKnown` (`src/game/save/SaveManager.ts`) is whom the rail has asked about or seen go down: written at the door (`recordBench`) and on either answer (`noteBenchAsked`). A save from before it reads as knowing every Pokémon it holds, and its first write starts from the stash as it stands, so a veteran's chest of old catches is never asked about one raid at a time; such a save still gets the old question, the one catch beside a lone Pokémon, once.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| Looking down with EEVEE at home: straight to the card, EEVEE never named. | The same look: TAKE EEVEE or NOT NOW, over the plates - CHARMANDER and PIDGEY SAFE, EEVEE AT RISK with the pack. |

After TAKE EEVEE the card is the same, and the raid's team is CHARMANDER, PIDGEY and EEVEE:

![](after-card.png)

## How it was made

1280x720, test-mode pixel builds of main at ab05beb3f (before) and of this branch (after), played with `tools/playtest/ai-player/act` from a save taken home from mission 9 (CHARMANDER L9 and PIDGEY L6 on the team, EEVEE L5 in THE CHEST since mission 6). `benchKnown` was written into that save by hand as this branch would have written it at mission 6's door: CHARMANDER and PIDGEY, not EEVEE. CONTINUE, THE RAID ARENA, a walk to the rail and one look down; on the branch, TAKE EEVEE and the card.
