# Missions 1 and 2, held to the ten tutorial rules

A tutorial rule-keeper pass (`.claude/skills/tutorial-rule-keeper-playtest/`) on 6 Dec 2026. It started from NEW GAME on a test-mode build of `main` at `572800db7` and went through mission 1 (the partner, the first raid, JOY's MEDICINE BAG) and mission 2 (the Policeman, MEOWTH'S HOARD, the BOLTHOLE KEY, the house). Then a third raid was jumped into on the same save, for rule 7. The hands were `tools/playtest/ai-player/act` at 800x600.

Every word was counted, not estimated. The game's test log heard each line (`eventLog`, kind `talked`), and the page's own dialogue box cut each one into the boxes a player reads (`DialogBox.shareIntoBoxes`). `words.md` is every box in the order it was said.

**The tally: 79 boxes, 31 over eight words, median 6 words, longest 19.** By place: the harbour 36 boxes (19 over), the raid 18 (9 over), battles 25 (3 over). Of the 31 over eight, 28 are somebody talking: Oak 19, the Policeman 4, Joy 3 and BLUE 2. The other three are the game's narration. The skill's own blind spot applies: eight words is a casual strategy game's line, and this game's people talk. So the count is the report, and what to cut is the designer's call.

## The verdicts

| Rule | Verdict | The picture that decides it |
|---|---|---|
| 1 Blend | PASS | `1-blend-the-rail.png` |
| 2 Do, not read | PASS | `2-do-the-first-fight.png` |
| 3 Spread it out | FAIL, at one moment | `3-spread-the-catch-box.png`, `3-spread-the-potion-box.png` |
| 4 Do it once | PASS | `4-once-the-pack.png` |
| 5 Fewer words | FAIL by the letter | `5-words-the-longest-box.png`, `words.md` |
| 6 Unobtrusive | PASS, at a price | `3-spread-the-catch-box.png` then `3-spread-the-potion-box.png` |
| 7 Adaptive | PASS | `7-adaptive-raid-3-lands-quiet.png` |
| 8 No noise | PASS | `8-noise-the-bar-after-mission-2.png` |
| 9 Visuals teach | PASS | `9-visuals-the-first-kit.png`, `9-visuals-the-hunters-glow.png` |
| 10 What people know | PASS | `2-do-the-first-fight.png` |

### 1 Blend: PASS

There is no lesson apart from the game. The partner is taken off THE RAID ARENA's rail, and Oak's three boxes there are the briefing: what a raid is, what mission 1 wants, and over the rail. The jump into the pit is the first raid starting.

### 2 Do, not read: PASS

The first fight is played. Oak's one line in it, "Wear it down with FIGHT, then throw a BALL!" (10 words), is said with the menu already up, and the BALL it names is on the menu under it. The Potion is given by opening the PACK and using it, not described.

### 3 Spread it out: FAIL, at one moment

Straight after the catch, three new things come in two boxes, while the raid clock runs:

- `OAK: Caught it! Now find JOY's MEDICINE BAG - follow the compass. Quick, a hunter heard that!` (17 words: the mission's thing, the compass turning to it, and the hunter).
- When the partner is hurt, `OAK: CHARMANDER is worn out! Open your PACK (B) and give it a POTION before the next fight.` (16 words: the PACK, its key and the Potion).

The pictures are 3:57 and 3:52 on the clock. Everything else in the first hour comes one thing at a time: the catch, then the bag, then Joy, then the Policeman, then the hoard's guard.

Smallest change: let the Potion line wait until the next step after the catch box, or say the hunter in a box of its own when it comes. `world/firstCatch.ts` has already been cut from three boxes to one here, so how far to go is the designer's choice.

### 4 Do it once: PASS

Each thing is done once before it matters. The catch on raid 1 is what mission 2's rim line leans on ("Take your new catch along too! With two, one faint won't end the raid."). The PACK is opened and a Potion used on raid 1 before any fight that could be lost (`4-once-the-pack.png`, with CLOCK STOPPED on it).

### 5 Fewer words: FAIL by the letter

31 of 79 boxes are over eight words. The longest is the first raid's landing, at 19 words:

> OAK: You're in! The compass by the clock points to a PIDGEY. Walk up to it and press SPACE.

It is the one box the first raid opens with (`FIRST_CATCH_LANDING_LINES`), and it already replaced two denser boxes. Next are the catch box (17), Oak's rim line on raid 2 (15) and the hoard opening (14). The median box is six words, and the battle boxes are FireRed's own, at three to five. The long boxes are people talking in the harbour, where no clock runs.

Smallest change, if the designer wants one: the landing box could lose the compass's place ("by the clock"), because the compass in the corner shows itself. That makes 15 words.

### 6 Unobtrusive: PASS, at a price

Teaching never covers the map or stops play. Oak speaks over his radio in the box at the bottom, with the square and the compass still showing. The price is that an ordinary box runs the raid clock: the two boxes after the catch cost five seconds. The PACK, where a newcomer reads the longest, stops the clock and says so in its corner.

### 7 Adaptive: PASS

On the same save, raid 3 landed in MILL SQUARE with no words at all. The compass alone pointed to OAK'S PARCEL (`7-adaptive-raid-3-lands-quiet.png`). The catch lesson is said only on a raid that teaches the catch (`catchLessonOpening`). "Quick, a hunter heard that!" is said only while the staged hunter is still to come. In a second new game BLUE came before the PIDGEY, and the catch box said nothing about a hunter. The Potion line comes only to a hurt partner.

### 8 No noise: PASS

The keys line grows with the game. At the rail on the first day it holds LOOK, FAVOURS, TEAM and THINGS. In a raid it holds OAK, LOOK, TEAM, PACK and MAP. After mission 2, inside THE BOLTHOLE, it holds eight keys, DECORATE among them, and each one does something by then (`8-noise-the-bar-after-mission-2.png`). SAY in your own house is the one to watch: it speaks to a visitor, and a newcomer has had none yet.

### 9 Visuals teach: PASS

The first jump's kit is three plates of pictures with three words under them: SAFE, AT RISK, AT HOME (`9-visuals-the-first-kit.png`). The hunter is shown by the red glow round the screen's edge (`9-visuals-the-hunters-glow.png`), and a prize by its own icon on the ground. The one place words do a picture's job is the landing box naming where the compass is (rule 5).

### 10 What people know: PASS

The fight is FireRed's: HP bars, FIGHT and BALL, "Wild PIDGEY appeared!", "Gotcha! PIDGEY was caught!". Joy's Center is FireRed's too: "We've restored your POKéMON to full health." None of it is taught again.

## How the pictures were made

From a test-mode pixels build (`VITE_EPTW_TEST_MODE=pixels`) at 800x600, with `act shot`. Two pictures come from an earlier pass the same evening on `main` at `94f48e2cf`: `2-do-the-first-fight.png` (the starter was SQUIRTLE there), which is the picture for rules 2 and 10, and `9-visuals-the-hunters-glow.png`. The word counts are from the page itself and do not depend on the build.
