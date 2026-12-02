# Tester personas for Escape from Pallet Town: every candidate, ranked

Research for the captain's question of 2 Dec 2026: is there a well-known tester whose published way of working could be made into a playtest skill, and which one suits this game best? This file keeps **everybody considered**, so that if the first skill earns its place the rest can be written from these notes.

The pick is **1, the softlock picker** (modelled on Pikasprey Yellow). The runner-up is **2, the tourist** (modelled on James Whittaker). The skill for the pick is `.claude/skills/softlock-picker-playtest/`; what it found on its first night is `docs/screens/softlock-picker-first-night/README.md`. Every candidate now has a skill of its own: `README.md` beside this file lists them.

Every skill made from this list follows the same rule as the first: **model the method from published work, never play the person.** No writing in their voice, no claim that they tested or approved anything, short attributed quotes only.

## How they were scored

Five questions, 0 to 5 each, 25 in all.

- **Material** - how much they have published about *how* they work, and can it be read (books, talks, posts, videos with captions)?
- **Method** - is the way of working stated plainly enough to be written as steps somebody else can follow?
- **Fit** - does it suit this game: a Pokemon-style extraction RPG on FireRed's look, with a hub, a shared harbour, friend rooms and a map maker, played by Olly's friends on a desktop or a phone?
- **New** - would it find things tonight's five hunters did not look for? They judged by eye from screenshots: looks, clarity, first-hour confusion, menus, phone fit.
- **Runs** - can an AI do it today with the hands we have (`tools/playtest/ai-player/act`, test mode, seeded saves, one watched browser)?

How firmly each entry rests on what was read tonight is marked: **read** (the page was fetched, or the video's captions were read), **snippet** (a search result's summary only; the page refused or was not opened), **found** (the address was gathered tonight and not read closely), **known** (well-known published work that was not opened tonight and should be read before its skill is written).

## The ranking

| # | Modelled on | The persona | Material | Method | Fit | New | Runs | Total |
|---|---|---|---|---|---|---|---|---|
| 1 | Pikasprey Yellow | The softlock picker | 4 | 5 | 5 | 5 | 4 | **23** |
| 2 | James Whittaker | The tourist | 4 | 5 | 3 | 4 | 5 | **21** |
| 3 | Ian Hamilton and the Game Accessibility Guidelines | The accessibility checker | 4 | 5 | 3 | 5 | 4 | **21** |
| 4 | The Spiffing Brit | The exploit hunter | 5 | 3 | 4 | 5 | 3 | **20** |
| 5 | Celia Hodent | The player's-brain reviewer | 5 | 5 | 4 | 2 | 4 | **20** |
| 6 | James Bach and Michael Bolton | The session tester | 5 | 5 | 3 | 3 | 4 | **20** |
| 7 | Any Austin | The world inspector | 4 | 3 | 4 | 5 | 4 | **20** |
| 8 | Elisabeth Hendrickson | The cheat-sheet explorer | 3 | 5 | 3 | 3 | 5 | **19** |
| 9 | Richard Bartle's "killer" | The griefer | 4 | 3 | 4 | 5 | 3 | **19** |
| 10 | Jrose11 | The solo-run balance tester | 5 | 4 | 4 | 4 | 2 | **19** |
| 11 | John Linneman, Digital Foundry | The frame-pacing analyst | 5 | 4 | 3 | 4 | 3 | **19** |
| 12 | Charles Schultz and Robert Bryant | The QA textbook | 3 | 5 | 3 | 3 | 4 | **18** |
| 13 | Josh Strife Hayes | The first-hour critic | 5 | 3 | 4 | 2 | 4 | **18** |
| 14 | Soren Johnson | The optimiser | 4 | 3 | 4 | 3 | 3 | **17** |
| 15 | Pokemon Challenges (Jan) | The hardcore nuzlocker | 4 | 3 | 4 | 4 | 2 | **17** |
| 16 | Razbuten | The non-gamer watcher | 3 | 4 | 5 | 1 | 4 | **17** |
| 17 | George Fan | The tutorial rule-keeper | 2 | 5 | 4 | 2 | 4 | **17** |
| 18 | Masahiro Sakurai | The director's checklist | 5 | 3 | 3 | 3 | 3 | **17** |
| 19 | Mark Brown, Game Maker's Toolkit | The design explainer | 5 | 3 | 3 | 2 | 3 | **16** |
| 20 | Let's Game It Out | The limit pusher | 5 | 2 | 2 | 4 | 3 | **16** |
| 21 | Jesse Schell | The lens deck | 4 | 4 | 3 | 2 | 3 | **16** |
| 22 | Steve Bromley | The games user researcher | 4 | 4 | 3 | 2 | 3 | **16** |
| 23 | TheZZAZZGlitch | The save breaker | 3 | 3 | 3 | 4 | 3 | **16** |
| 24 | Werster | The speedrun router | 3 | 2 | 4 | 4 | 2 | **15** |
| 25 | Medlock, Wixon and colleagues (RITE) | The fix-it-tomorrow loop | 2 | 5 | 3 | 2 | 3 | **15** |
| 26 | Steve Swink | The game-feel measurer | 3 | 4 | 3 | 3 | 2 | **15** |
| 27 | pannenkoek2012 | The mechanics dissector | 3 | 4 | 2 | 4 | 1 | **14** |
| 28 | Mike Ambinder and Valve | The playtest scientist | 3 | 3 | 3 | 2 | 2 | **13** |
| 29 | Ben "Yahtzee" Croshaw | The acid reviewer | 5 | 1 | 2 | 2 | 2 | **12** |

Scores are judgement, made once by one reader in one night. The top of the list is solid; from about 8 down, two points either way is noise.

---

## 1. Pikasprey Yellow -> the softlock picker (23) - THE PICK

- **Who.** YouTuber on the mainline Pokemon games; best known for "Soft Lock Picking": ruin a save with nothing but the game's rules, then try to rescue it.
- **Tests for.** States a game cannot be played on from. Promises broken: you can always fight, always lose, always heal, always get home.
- **How.** Numbered recipe, save inside the trap, go over every exit, make it worse, price the escape in hours, say the verdict either way. All in `.claude/skills/softlock-picker-playtest/source-notes.md` with the lines.
- **Material.** 82 videos; captions of 37 read or searched tonight, about 105,000 words. *Read.*
- **Why first.** It is the only candidate whose published work is on this very family of games (FireRed and LeafGreen among them), whose method is said out loud step by step in every video, and whose target - the save - is exactly what an extraction game with wipes, a raid that survives a reload, one-time scenes and a shared town puts most at risk. Nobody else tonight looked for it.
- **Blind spots.** Fun, looks, teaching, balance, phones, accessibility; over-rates rare states. `.claude/skills/softlock-picker-playtest/SKILL.md` section 8.
- **Sources.** `https://www.youtube.com/@Pikasprey`; videos `x3p2F0hUsBc`, `BKSWywJO2w8`, `9f_3yOTN78w`, `CClsivwN8aw`, `dQ335OKbVt0`, `uw8Xs0sllHI`, `r0L6c8PvF-0`, `D1l_CjOsKUI`, `tHtocPlnA50`, `VGlZu2hoAiE`, `zA8dbjHJ1DI`; `https://tvtropes.org/pmwiki/pmwiki.php/WebVideo/Pikasprey` (snippet); ShoddyCast's `https://www.youtube.com/watch?v=M8C8dHQE2Ro`.

## 2. James Whittaker -> the tourist (21) - THE RUNNER-UP

- **Who.** Software testing author, formerly of Microsoft and Google. *Exploratory Software Testing* (Addison-Wesley, 2009) turned exploratory testing into a set of named **tours**.
- **Tests for.** Breadth: the parts of a product nobody visits on the happy path.
- **How.** The product is a city and the tester a tourist with an itinerary. Each tour is one strict rule for a whole session. The ones that map straight onto this game:
  - *Guidebook* - do exactly what the manual says, "never deviating from its lead" (here: the README, HELP, every hint line).
  - *Money* - the features that sell the product (the first raid, the jump, the extraction).
  - *Landmark* - pick landmarks and visit them in a different order each time (rooms, keepers, exits).
  - *Intellectual* - ask the hardest questions (fullest pack, longest name, six level-100s, every overlay open).
  - *FedEx* - follow one piece of data through the whole system (one item: ground, pack, locker, chest, Bill's shelf, workshop).
  - *Garbage collector's* - every screen, briefly, in order.
  - *Bad neighbourhood* - go where the bugs already cluster (here: `git log`, the files most often fixed).
  - *Museum* - the legacy code (the seven save versions, the retired maps).
  - *Back alley* - the least-used features (the console under the telly, the Game Corner's second cabinet, the boutique).
  - *All-nighter* - never close it (memory, timers, the day's notice rolling over).
  - *Couch potato* - do as little as possible; accept every default.
  - *Obsessive-compulsive* - the same action again and again.
  - *Antisocial* (opposite, crime spree, wrong turn) - the least likely input, the bad input, the right steps in the wrong order.
  - *Saboteur* - take away what it needs (go offline, fill storage, close the other tab).
  - *Rained-out* - start a thing and cancel it half way (every menu, every question).
  - *Supermodel* - looks only. *Lonely businessman* - the feature furthest from the start. *After-hours* - what runs when nobody is working (night raids, the Day-Care). *Collector's* - every output the product can make (every result screen).
- **Why second.** The most explicit professional method found; one skill gives about fifteen distinct hunts; it runs today; and it complements the pick exactly (the picker goes deep on one promise, the tourist goes wide). It lost points only for being written about office software, not games.
- **A skill would say.** Trigger: before a broad bug hunt. Step 1 pick one tour and say its rule; step 2 hold to it for the whole session; step 3 note everything off the path without following it; step 4 report by tour. Blind spots: shallow by design; says nothing about fun or feel; a tour's rule can become a ritual.
- **Sources.** *Read:* `https://learn.microsoft.com/en-us/archive/blogs/james_whittaker/the-touring-test`, `.../tour-of-the-month-the-landmark-tour`, `.../tour-of-the-month-the-intellectuals-tour`; the book excerpt at `https://learn.microsoft.com/en-us/previous-versions/visualstudio/visual-studio-2013/jj620911(v=vs.120)`; the full list of tours at `https://strazzere.blogspot.com/2009/10/`; a critique at `https://developsense.com/blog/2009/04/of-testing-tours-and-dashboards`. The book itself: *known*, get it before writing the skill.

## 3. Ian Hamilton and the Game Accessibility Guidelines -> the accessibility checker (21)

- **Who.** Accessibility specialist and co-author of the Game Accessibility Guidelines, a free checklist in three tiers (basic, intermediate, advanced) across motor, cognitive, vision, hearing and speech.
- **Tests for.** Who is shut out: colour-only signals, small text, keys that cannot be changed, timing that cannot be eased, flashing, sound-only cues, one-handed play.
- **Why it ranks.** Nobody is looking, the checklist is as explicit as a method gets, and this game leans on things the guidelines name: a five-minute clock that cannot be eased, a fainted Pokemon shown only by going grey on the TEAM chip, water told from grass by a tint, keys named on screen, small text on a phone.
- **A skill would say.** Trigger: before shipping any screen, and once a month over the whole game. Steps: walk the basic tier line by line with a screenshot per line; simulate the common colour deficiencies on those screenshots; play one raid with sound off and one with one hand; list each failure with the guideline's own wording. Blind spots: a checklist finds barriers, not delight; it cannot say whether a fix spoils the look.
- **Sources.** *Read:* `https://gameaccessibilityguidelines.com/`. *Snippet:* an AbilityNet interview. His talks and blog: *known*.
- **Caution.** A checklist skill more than a person; name it after the guidelines.

## 4. The Spiffing Brit -> the exploit hunter (20)

- **Who.** British YouTuber with several million subscribers, whose running joke is the title "X is a perfectly balanced game with no exploits".
- **Tests for.** Loops that pay out more than they cost: infinite money, duplication, a shop that buys dearer than it sells, an AI that can be talked out of anything.
- **How (seen in the two videos read).** Name the resource; find the cheapest thing that turns into it; find where the game forgot a limit; do it from "as early as humanly possible"; then scale it until something breaks. The Stardew video opens by saying why small teams are easy prey: "not exactly much time for testing and exploit fixing".
- **Fit.** High: money is loot here, Bill barters, Brock's workshop is the sink, the Game Corner pays coins, the Day-Care grows a Pokemon half a level a raid, a wipe restocks the kit. Friends will find the loop and tell each other.
- **A skill would say.** Trigger: before any change to prices, payouts, the workshop, the Day-Care, restocks or anything that hands something out. Steps: list every faucet and every sink; for each faucet ask what stops it being run again at once; try the shortest raid, the deliberate wipe, the reload, the second tab; price the loop in pounds per minute. Blind spots: a comic act, so the method is implied not stated; ignores anything without a number on it; entertainment picks the spectacular over the likely.
- **Sources.** *Read (captions):* `gPNCyMp1QVA` (Stardew Valley, 5.3M views), `xszh8hfMGu8` (Civilization 6). *Snippet:* TV Tropes and All The Tropes pages; Social Blade for the count.

## 5. Celia Hodent -> the player's-brain reviewer (20)

- **Who.** PhD in psychology; UX at Ubisoft and LucasArts, then Director of UX at Epic on Fortnite (2013 to 2017). *The Gamer's Brain* (CRC Press, 2017).
- **Tests for.** Whether a player can perceive, attend to, remember and want what the game needs them to. Two pillars: **usability** (signs and feedback, clarity, form follows function, consistency, minimum workload, error prevention and recovery, flexibility) and **engage-ability** (motivation, emotion, game flow).
- **Why not higher.** Tonight's fresh-eyes hunters already do a rougher version of it. As a sharper frame for the same hunt it would be the best *upgrade* to an existing hunter rather than a new one.
- **A skill would say.** Trigger: before judging any screen a new player meets. Steps: for each screen name the one thing the player must notice, and check it wins the eye; check every sign has feedback; count what must be held in the head; ask what the player wants next and whether the screen offers it. Blind spots: explains why something confuses, not whether the game is good; needs real players to be sure.
- **Sources.** *Read:* `https://celiahodent.com/understanding-the-success-of-fortnite-ux/`, `https://www.gamedeveloper.com/design/a-quick-ux-lesson-from-gdc-masterclass-teacher-celia-hodent`. Not yet read: the talk transcripts at `https://celiahodent.com/the-gamers-brain/` and the book.

## 6. James Bach and Michael Bolton -> the session tester (20)

- **Who.** Bach worked in software testing at Apple and Borland, and before that programmed games at Spinnaker Software; with Bolton he teaches Rapid Software Testing. *Lessons Learned in Software Testing* (2001).
- **Tests for.** Everything, by plan: the **Heuristic Test Strategy Model** ("a set of guideword heuristics designed to help you think better about test strategy"), **SFDIPOT** for what a product is made of (structure, function, data, interfaces, platform, operations, time), **FEW HICCUPPS** for how you know something is wrong, and **session-based testing**: a charter, a fixed time box, a written debrief.
- **A skill would say.** Trigger: before planning any test effort bigger than one session. Steps: write a charter in one sentence; walk SFDIPOT to find what was not thought of; run 60 to 90 minutes; debrief in a fixed form (what was tested, bugs, issues, how much of the time was setup). Blind spots: it is a way of thinking, so two testers get two results; nothing about games in particular.
- **Why here.** It is the best *frame for running a fleet of hunters* - charters and debriefs are what tonight's hunts already half do.
- **Sources.** *Read:* `https://www.satisfice.com/download/heuristic-test-strategy-model` (the page; the PDF is behind a download step), `https://en.wikipedia.org/wiki/James_Marcus_Bach`, `https://en.wikipedia.org/wiki/Session-based_testing`, and FEW HICCUPPS as summarised at `https://pmo.its.uconn.edu/2017/12/21/heuristics-and-oracles/`.

## 7. Any Austin -> the world inspector (20)

- **Who.** YouTuber who takes game worlds literally: "Unremarkable and odd places in..." Skyrim, Breath of the Wild, Tears of the Kingdom. (By reputation his other videos follow one ordinary thing, a river or a town's jobs, through a whole world; not checked tonight.)
- **Tests for.** Whether a world holds together when looked at as a place: where the water goes, who lives where, what a path is for, the corners nobody was meant to study.
- **Fit.** Greystone Vale is drawn by hand, district by district, with locals who each have a tale. Nobody is checking that the mill race reaches the mill.
- **A skill would say.** Trigger: after any district is drawn or redrawn. Steps: pick one ordinary thing (a river, a road, a fence line, a job) and follow it to both ends; count homes against people; stand in the three least interesting places and say what is there; photograph each. Blind spots: charm over function; it will love a dead end the routes need gone.
- **Sources.** *Titles only* (captions were refused tonight): `FV2PXuBnNf0`, `YhrwEgzi6CE`, `gGDyB8t1zgE`. Read the captions before writing the skill.

## 8. Elisabeth Hendrickson -> the cheat-sheet explorer (19)

- **Who.** Author of *Explore It!* (Pragmatic Bookshelf, 2013) and, with James Lyndsay and Dale Emery, the one-page **Test Heuristics Cheat Sheet** (2006).
- **Tests for.** Edges, by a list of small tricks: Goldilocks (too big, too small, just right), zero-one-many, interrupt, starve, reverse, follow the data, never and always, boundaries, CRUD.
- **A skill would say.** Trigger: when a hunter has run out of ideas on a screen. Steps: take one variable on the screen; run the list down it; one line per try. Blind spots: no priorities; a list invites box-ticking.
- **Sources.** *Snippet:* `https://www.ministryoftesting.com/articles/test-heuristics-cheat-sheet` (the page refused the fetch). The book: *known*.
- **Note.** Best folded into the tourist's skill as its pocket card rather than made alone.

## 9. Richard Bartle's "killer" -> the griefer (19)

- **Who.** Co-creator of MUD; his 1996 paper *Hearts, Clubs, Diamonds, Spades* sorts players into achievers, explorers, socialisers and killers.
- **Tests for.** What one player can do to another's evening. The killer is the type that acts on other players rather than on the world.
- **Fit.** The harbour is shared and live, friends raid in rooms, houses can be visited, maps can be published.
- **A skill would say.** Trigger: before any change to the shared harbour, rooms, visits, phrases or published maps. Steps: with two tabs, try to block, crowd, follow, spam, strand and mislead the other player; try it from a visit; try it with a published map; say what the victim could do about it. Blind spots: assumes malice among friends; needs two players' worth of browser.
- **Sources.** *Known, not opened tonight:* the paper at `https://mud.co.uk/richard/hcds.htm`, and *Designing Virtual Worlds* (2003).
- **Caution.** A design theory, not a tester; the persona is the type, not the man.

## 10. Jrose11 -> the solo-run balance tester (19)

- **Who.** YouTuber who beats Pokemon Red and Blue with one of Kanto's 151 at a time, alone, timed, and ranks them against each other. Smogon published a tier list built on his runs.
- **Tests for.** Balance by brute fact: which Pokemon make the game trivial, which make it impossible, where the walls are.
- **How (seen in the Hypno video).** Fixed rules, one variable, the in-game clock as the measure, every reset counted, then compare against the runs before it.
- **Fit.** This game's roster is the same 151 on FireRed's formulas. "Can you finish the chain with only a Magikarp?" is a real question here.
- **Why not higher.** Each data point is hours of play; the hands are too slow for it today.
- **Sources.** *Read (captions):* `qzS8MrI5mAg`. Titles: `DQoZSpccB0Q`, `kWJjsl_BOzU`. *Snippet:* Smogon's "Red & Blue Tier List: Pre-Evolved Pokemon Solo Run Edition". A FireRed-native alternative: Scott's Thoughts (`yo9dceJQuFU`, `Dh1Ptg8hsDg`), read in part.

## 11. John Linneman, Digital Foundry -> the frame-pacing analyst (19)

- **Who.** Digital Foundry is the technical-analysis outlet whose videos measure how games run. John Linneman is its voice on retro games and pixel art.
- **Tests for.** How a game moves on the glass: frame pacing, scrolling judder, uneven pixels when the picture is stretched by a number that is not whole, input lag.
- **How.** Capture, then count: frame times on a graph, the same scene side by side, a scroll stepped frame by frame.
- **Fit.** A pixel game stretched to any browser window and a phone. The repo already has `tools/playtest/walkJudder.mjs` for one such fault and `src/game/display/stage.ts` for the scaling.
- **A skill would say.** Trigger: after any change to the stage, camera or movement. Steps: record per-frame camera distance on a straight walk and a diagonal one; check the scale is a whole number at each window size and say what is done when it is not; photograph a scroll at three speeds; time a key press to its first frame. Report numbers and a strip of frames.
- **Blind spots.** Says nothing about whether the game is good. Needs real-speed runs, which this machine rations.
- **Sources.** *Snippet:* The Ringer's 2021 profile of Digital Foundry. Their videos: *known*, not opened tonight.

## 12. Charles Schultz and Robert Bryant -> the QA textbook (18)

- **Who.** Authors of *Game Testing: All in One* (third edition, 2017), the standard textbook for game QA.
- **Tests for.** Coverage you can count: every pairing of settings, every path through a flow.
- **How.** Tools from the book: **combinatorial tables** (every pair of values tested at least once), **test flow diagrams** (the game as states and events, with paths drawn through them), **cleanroom testing** (tests weighted by what players really do), **test trees**, and **defect triggers** (the situations that shake bugs out, such as start-up, stress, an exception and a restart).
- **A skill would say.** Trigger: before signing off any feature with more than three settings or states. Steps: list the parameters and their values; build the pairwise table; run every row and mark it; draw the flow and walk its shortest path, its longest, and one through every exception. The first table to build here: {how a raid ends} x {party state} x {where the page was reloaded} x {square under cloud or open}.
- **Why it matters next to the pick.** It is the systematic twin of the softlock picker. The picker follows a hunch to the edge of one guard; this fills the whole grid. Tonight's finding is one cell of that table, and the veteran hunter's is the cell beside it.
- **Blind spots.** Slow. Says nothing about feel. A table is only as good as the parameters somebody thought to list.
- **Sources.** *Known:* the book, not opened tonight. Read it before writing the skill.

## 13. Josh Strife Hayes -> the first-hour critic (18)

- **Who.** YouTuber best known for "Worst MMO Ever?", in which he plays the opening hours of one online game after another and asks whether a newcomer would stay.
- **Tests for.** The first hour: what the game shows, what it asks for, how long before the player does something that *is* the game, and what it tries to sell.
- **How.** The same walk every time: making a character, the tutorial, the first fight, the first town, the menus, the shop; then a verdict on whether he would go on.
- **A skill would say.** Trigger: after any change to the first raid or the harbour's opening. Steps: start a new save with a timer; write down the minute of the first choice, the first fight, the first reward, and the first time the game explains something twice; list everything on screen that cannot be used yet; end with "would I play a second raid, and why". Use George Fan's ten rules (17) as the checklist inside it.
- **Blind spots.** Habits from online games (shops, grind, other players) only half apply. It is taste, so two runs differ.
- **Why this low.** Tonight's fresh-eyes hunters already do most of it. Its value is as their rubric.
- **Sources.** *Snippet:* a PC Gamer profile. The videos: *known*, not opened tonight.

## 14. Soren Johnson -> the optimiser (17)

- **Who.** Lead designer of Civilization IV. Writes the Designer Notes column.
- **Tests for.** Whether the best way to win is also a fun way to play. His line: "Given the opportunity, players will optimize the fun out of a game."
- **A skill would say.** Trigger: before any change to rewards, the stake, fleeing, or what a raid pays. Steps: find the dullest way to make progress (the shortest raid, fleeing everything, walking straight out, one over-levelled Pokemon, the same safe exit every time); play it five times; say what it paid against an honest raid; if dull pays best, that is the finding.
- **Blind spots.** Assumes players optimise. Friends playing for a laugh may not.
- **Use.** Close kin to the exploit hunter (4). Fold them into one skill: the exploit hunter finds what is broken, the optimiser finds what is merely boring and pays.
- **Sources.** *Read:* `https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/`.

## 15. Pokemon Challenges (Jan) -> the hardcore nuzlocker (17)

- **Who.** Streamer and YouTuber known for finishing the hardest Nuzlocke runs.
- **Tests for.** Whether a game gives a careful player enough to plan a risk: damage ranges, what the other side carries, how its AI chooses, what one mistake costs.
- **How.** Hardcore Nuzlocke rules (a fainted Pokemon is gone, no items in battle, level caps), with every fight planned from the numbers before it starts.
- **Fit.** An extraction game's wipe is a Nuzlocke's death, so the lens fits. Can a boss, a gym leader or a hunter be planned for from what the game shows, or only by dying to it once?
- **A skill would say.** Trigger: after any change to a boss, a gym or a hunter. Steps: before the fight, write down everything the game has told you about it; plan it; play it once with no reload; list each thing that decided the fight which the game had not shown.
- **Blind spots.** Expert play. Says little about a newcomer. Slow.
- **Why this low.** The method lives in long streams, so little of it could be read tonight.
- **Sources.** *Snippets only:* a community guide to the hardcore rules (`https://garygoessky.github.io/nuzlocke.github.io/`) and press coverage.

## 16. Razbuten -> the non-gamer watcher (17)

- **Who.** YouTuber whose series "What Games Are Like For Someone Who Doesn't Play Games" sits somebody who does not play in front of a game and says nothing. "I didn't give her any advice or instructions; I just watched."
- **Tests for.** Everything a game assumes its player already knows.
- **On FireRed itself.** It is one of the games in his RPG video, and it did well: she liked seeing "approximately how much health her opponent had at all times", and knowing fights came only in tall grass.
- **A skill would say.** Play as somebody who has never held a controller: read nothing twice, press only what the screen names, and write down every moment the game assumed something. Two checks to keep from his FireRed session: is danger always visible before it lands, and is progress in a fight always on screen?
- **Why this low.** The newcomer persona in `tools/playtest/ai-player/PLAYTEST.md` is already this. Add his two checks to it and nothing more is needed.
- **Sources.** *Read (captions):* `ax7f3JZJHSw`, `YBRTg74ZhLU`. *Found:* `https://80.lv/articles/what-games-are-like-for-non-gamers`.

## 17. George Fan -> the tutorial rule-keeper (17)

- **Who.** Designer of Plants vs. Zombies. One talk, "How I Got My Mom to Play Through Plants vs. Zombies" (GDC 2012).
- **Tests for.** Whether a game teaches without seeming to.
- **How.** Ten rules: blend the tutorial into the game; let the player do, not read; spread the teaching out; get the player to do it once; use fewer words ("a maximum of eight words on the screen at any given moment"); use unobtrusive messaging; use adaptive messaging; don't create noise; use visuals to teach; leverage what people already know.
- **A skill would say.** Trigger: after any change to the first raid. Steps: ten checks, one per rule, one screenshot each, on a new save. Count the words in every box. Small, sharp, done in twenty minutes.
- **Use.** Fold into the first-hour critic (13) as its checklist.
- **Sources.** *Read (captions; rules 4 to 10 heard in his words):* `fbzhHSexzpY`. *Found:* `https://www.gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan`, `https://gdcvault.com/play/1015541/`.

## 18. Masahiro Sakurai -> the director's checklist (17)

- **Who.** Director of Kirby and Super Smash Bros. His channel "Masahiro Sakurai on Creating Games" (from August 2022, subtitled in English) is hundreds of short lessons.
- **Tests for.** Everything, briefly: one lesson each on risk and reward, feel, UI, sound, and how a team works.
- **On bugs.** He describes the professional pipeline: regular builds, checklists, a reproduction for every ticket, and ranks, with the top rank kept for a game that hangs or corrupts its save. (The captions read were machine-made, so no line is quoted.)
- **A skill would say.** Not a hunt: a report standard for every hunter. Each finding gets a rank (the top one only for a hang or a damaged save), exact steps, how often it happens, and the build it was seen on.
- **Use.** His top rank is exactly the softlock picker's target, which is a good argument for the pick. As a skill of his own it is too broad.
- **Sources.** *Read (captions, in full):* `mQJEWMmZutA`. Titles only: `yIXB0vGJBuw`, `FXqEykD5Ub4`.

## 19. Mark Brown, Game Maker's Toolkit -> the design explainer (16)

- **Who.** Runs Game Maker's Toolkit, a YouTube channel on game design, and made his own game in public (the "Developing" series).
- **Tests for.** As a critic: whether a mechanic teaches itself. As a developer: whether what he assumed about players is true.
- **How (in the videos read).** Watch people play and say nothing: "spend more time watching how your playtesters play than listening to what they say". He names an assumption he "never actually checked". On Valve: "playtesting is simply watching people play through a chunk of the game".
- **A skill would say.** Trigger: at a design review. Steps: write down three things the design assumes a player will do; read a fresh hunter's run for each; mark each assumption held or broken.
- **Also.** By reputation his "Designing for Disability" series covers the accessibility checker's ground (3). Look at it when writing that skill. *Known*, not opened.
- **Sources.** *Read (captions):* `9Yomqk0C6kE`, `2G84mU3WPaE`, `OyWtPQfehKc`. *Found:* `https://en.wikipedia.org/wiki/Game_Maker%27s_Toolkit`.

## 20. Let's Game It Out -> the limit pusher (16)

- **Who.** A YouTuber who plays building and management games in the least intended way possible.
- **Tests for.** Limits: how many, how big, how far, how long before the game falls over.
- **How (in the video read).** Find a counter with no ceiling; push it until the frame rate dies; then feed one system into another.
- **Fit.** Low for the raids, which are bounded on purpose. Real for **MAKE A MAP** (the biggest map, the most doors, the most figures) and for decorating the Bolthole.
- **A skill would say.** Trigger: before the map maker or the house gets a new thing to place. Steps: place the most of everything; save, publish and load it; time each; find the first thing that slows, clips or refuses, and whether the refusal is said plainly.
- **Sources.** *Read (captions):* `t2X3wlvoShg`. *Snippet:* TV Tropes.

## 21. Jesse Schell -> the lens deck (16)

- **Who.** Game designer and teacher at Carnegie Mellon. *The Art of Game Design: A Book of Lenses* gives more than a hundred "lenses", each a short set of questions to ask of a design.
- **Tests for.** Nothing by play. It is a way to question a design from a hundred sides.
- **A skill would say.** Trigger: at a design review, or when a hunter's report says "this feels flat" and cannot say why. Steps: pick five lenses that fit the screen in hand; answer each question in one line from what is on screen; keep the answers that surprised you.
- **Blind spots.** No play, no evidence. Easy to answer the questions the way you already believe.
- **Sources.** *Known:* the book and its card deck, not opened tonight.

## 22. Steve Bromley -> the games user researcher (16)

- **Who.** Games user researcher. Wrote *How To Be A Games User Researcher* and runs `https://gamesuserresearch.com/`.
- **Tests for.** What real players do, think and misunderstand, by studying them properly.
- **How.** Set the question first; choose the method to fit it (watching, thinking aloud, an interview, a survey); report each finding with a severity and its evidence.
- **A skill would say.** Not a hunter: a plan for the first evening Olly's friends play. One question per session; watch and do not help; write down what they did before what they said; grade each finding by how many of them hit it.
- **Blind spots.** Needs people. An AI pretending to be a participant is not one.
- **Sources.** *Snippet:* the site. The book: *known*.

## 23. TheZZAZZGlitch -> the save breaker (16)

- **Who.** Pokemon glitch researcher on YouTube, known for explaining how the old games' memory can be bent.
- **Tests for.** What a game does with data it never expected.
- **Fit.** His memory tricks do not carry over to a browser game. One idea does: hand the game a save it did not write. `SaveManager` accepts seven versions, and the save is plain text in the browser's storage.
- **A skill would say.** Trigger: after any change to the save format or to what is read from storage. Steps: take a good save; break one field at a time (missing, the wrong kind, huge, negative, from a newer version); load each; the game must either play or say plainly why not, and never show an empty vault. This is the softlock picker's forbidden half, done on purpose: here editing storage by hand is the point.
- **Blind spots.** Players do not do this. A finding here is about sturdiness, not play.
- **Sources.** *Known:* the channel, not opened tonight.

## 24. Werster -> the speedrun router (15)

- **Who.** Pokemon speedrunner with records across the series.
- **Tests for.** The fastest line through a game, and every place the intended order can be skipped.
- **Fit.** Good. Exits, gates, keys, ledges and a five-minute clock are a router's material.
- **A skill would say.** Trigger: after a map, a gate or the contract chain changes. Steps: state the goal (a contract banked, a gym beaten); find the shortest run of raids that reaches it; try each step out of order; report every gate passed without its key and every raid that turned out to be pointless.
- **Why this low.** The method lives in streams and route notes. Almost none of it could be read tonight.
- **Sources.** *Snippets:* press coverage. *Found:* `https://www.speedrun.com/pkmnfrlg` for FireRed's own routes.

## 25. RITE (Medlock, Wixon, Terrano, Romero and Fulton) -> the fix-it-tomorrow loop (15)

- **What.** Rapid Iterative Testing and Evaluation, from Microsoft's games user research group (2002). When a tester hits a clear problem, fix it before the next tester sits down, and let the next tester prove the fix.
- **A skill would say.** Not a persona: a way to run the fleet. After each hunter's report, fix the findings with an obvious cause at once, and send the next hunter in on the fixed build with the old finding as a check. Tonight's hunt-then-fix workers are already close to it.
- **Sources.** *Read:* `https://en.wikipedia.org/wiki/RITE_method`.

## 26. Steve Swink -> the game-feel measurer (15)

- **Who.** Designer. Wrote *Game Feel: A Game Designer's Guide to Virtual Sensation* (2008).
- **Tests for.** How control feels, taken apart into things that can be measured: input, response, context, polish, metaphor, rules.
- **A skill would say.** Trigger: after any change to walking, the camera, the jump, a menu's cursor or a battle's timing. Steps: time press-to-movement; measure how long a step, a turn and a menu move take; list every response that has no sound or no motion; compare with FireRed's own numbers.
- **Blind spots.** Needs frame-level capture at real speed. Grid movement has less to feel than the platformers the book is about.
- **Sources.** *Known:* the book, not opened tonight.

## 27. pannenkoek2012 -> the mechanics dissector (14)

- **Who.** YouTuber who takes Super Mario 64's movement and collision apart to the last detail.
- **Tests for.** What a system really does at its edges, by documenting it exhaustively.
- **Fit.** Low: grid movement leaves little to take apart. One place it would pay: `src/game/movement/stepClock.ts` and the hunter's pursuit, where a tile and a frame meet.
- **A skill would say.** Take one small system; write down every rule it follows, from the code; build a case for each rule in play; report where play and code disagree.
- **Sources.** *Known:* the channel, not opened tonight.

## 28. Mike Ambinder and Valve -> the playtest scientist (13)

- **Who.** Experimental psychologist who led Valve's playtesting research. His 2009 talk is "Valve's Approach to Playtesting".
- **Tests for.** Whether a design does to players what its designer predicted, treated as an experiment.
- **How.** State the prediction first; watch; measure what can be measured; change one thing; test again.
- **A skill would say.** Not a hunter: a discipline for whoever briefs one. Every brief names what the designer expects a player to do, and the report says whether they did.
- **Blind spots.** Needs people and instruments.
- **Sources.** *Read:* `https://en.wikipedia.org/wiki/Mike_Ambinder` and the Game Maker's Toolkit video `9Yomqk0C6kE`. The 2009 slides (`https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ValvesApproachToPlaytesting.pdf`) were downloaded but could not be opened here.

## 29. Ben "Yahtzee" Croshaw -> the acid reviewer (12)

- **Who.** The critic behind the fast, sour video reviews Zero Punctuation.
- **Why last.** Opinion at speed, with no stated method that somebody else could follow. A skill built on it would be an impression of a voice, which is exactly what these skills must not be.
- **Sources.** *Known.*

## Left out

Decided when the personas were written (2 Dec 2026): nobody who has died is modelled. The check below is kept with no name on it, as the tourist's Settings tour.


- **TotalBiscuit (John Bain)** - his port reports, which open the options menu before anything else, are a clean, repeatable check and would score about 20 (*read:* captions of `ak7Sqs_ituU`). He died in 2018. Modelling a skill on somebody who cannot object is a different thing from modelling one on a living author, so it is left out of the ranking. The check itself (settings, key rebinding, window sizes, volume, text speed) can go into the tourist's skill with no name on it.

## Set aside

- **Pirate Software (Jason "Thor" Hall)** - former QA; little written about method, much argument about the man.
- **Tim Cain**, **Tim Rogers**, **Richard Lemarchand**, **Tracy Fullerton**, **Graham McAllister** - designers and teachers with good material on playtesting, none with a way of *testing* distinct enough from 5, 6 and 22.
- **SmallAnt** - challenge runs; the same lens as 10 and 15 with less method on the page.

## One piece of research that backs the whole idea

Holmgard, Green, Liapis and Togelius, "Automated Playtesting with Procedural Personas through MCTS with Evolved Heuristics" (`https://arxiv.org/abs/1802.06881`): different artificial players with different aims find different things in the same level. That is the captain's idea, tested.

## If the first skill works: the order to build the rest

1. **The tourist** (2), with Hendrickson's card (8) and the options check folded in. Fifteen hunts from one skill.
2. **The exploit hunter** (4), with the optimiser (14) folded in. The thing friends will brag about.
3. **The accessibility checker** (3). The thing nobody will tell you.
4. **The griefer** (9), once friend rooms are busy.
5. **The world inspector** (7), each time a district is finished.
6. **The player's-brain reviewer** (5) and the tutorial rules (17), as a sharper brief for the fresh-eyes hunters already running.
7. **The session tester** (6), not as a hunter but as the way to brief and debrief all the others.

Then pick who to send by what changed: a new scene or anything that saves -> the softlock picker; a price or a payout -> the exploit hunter; a new screen -> the accessibility checker and the brain reviewer; a new district -> the world inspector; anything shared -> the griefer; "just look everywhere" -> the tourist.
