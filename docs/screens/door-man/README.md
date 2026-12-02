# The man at the Raid Arena's door: welcome home

Olly, 1 Dec 2026, on the Gym Guide outside THE RAID ARENA: "that NPC that you
speak to outside the raid arena needs a total rework and see how we can tie him
in better to the game" ... "he basically reminds you of your mission and it just
doesn't work very well". Offered a job of his own (a bookie, an announcer,
BLUE's corner man), he wanted none of them: "he can just be pretty simple, he
doesn't need this whole backstory" (2 Dec). From three simple ways, each shown
as a finished still, he picked B: "go for B, your pick".

**The feeling.** When I come home from a raid, the man at the door turns to
watch me come out, and when I go over, he says the one thing about that raid I
would have told him myself. A blind judge put what a player would tell a friend
in their own words: "The door guy saw I got out with four seconds left and lost
it."

## What changed

- After a raid he says one line about it, in one box, read off the raid log
  (`run/raidLog.ts`). Every line names one real thing from that raid: the
  seconds left, a hunter on your tail, a catch, who beat you, where you went in.
  It is the same line until the next raid, as a FireRed townsperson says the
  same thing twice.
- He wears no "!". Olly, 1 Dec 2026: "with the guys that reveal the map, they
  shouldn't have the exclamation mark or any indication". He stands still and
  turns his head to follow the player round the forecourt instead, while he has
  a word on a raid he has not talked about yet, or a gym honour he has not seen
  on them. Once he has said it, he goes back to his beat.
- The first raid and the hundredth have lines of their own.
- No job read-out and no gym lectures. The board is Oak's, and a gym's level is
  on its own door.
- His gasps at a gym honour are kept, and come first.
- Oak says what a survey stake is, in his own words, the first time his board
  would pin a survey job up: on the cork board in his lab, or at the rail while
  the lab is under the cloud. The Gym Guide used to say it after any raid,
  whether or not there was a survey job.

## Before and after

All at 1200x768 on the save a real raid kept (`raid.mjs --save-out`): out in
0:10, 4:49 left, nothing caught, the save's third raid. Each later row writes
one raid into that save's log and reads it back through the game.

| | Before (`main`) | After |
| --- | --- | --- |
| Out of the door | ![](before-at-the-door.png) a "!" over him, on his beat | ![](after-at-the-door.png) no "!": he has stopped and looks at you |
| Going by below him | ![](before-going-by.png) the "!", his back to you | ![](after-going-by.png) his head follows you down |
| Spoken to | ![](before-his-word.png) box 1 of 5: four boxes on survey stakes, then the day's job | ![](after-his-word.png) box 1 of 1: "In and out in 0:10? Quick work, champ!" |
| Six raids, first box of each | ![](before-six-raids.png) the stakes, then the day's job five times, each with two more boxes on the next gym | ![](after-six-raids.png) the real raid, the first raid, four seconds left, a PIKACHU, LORELEI twice, the hundredth |
| Oak's board, stakes not yet heard | ![](before-oaks-board.png) no survey job: it waited for the Gym Guide | ![](after-oaks-board.png) Oak says what his stakes are, then the LINE SURVEY |

## Everything he can say

`src/game/base/gymGuide.ts`, first match wins, each line one box
(`gymGuide.test.ts` holds every one to it):

1. A gym honour he has not seen yet: his gasp, as before.
2. The hundredth raid: "A hundred raids, champ. They'll put you on a statue."
3. The first raid: "You came back! First raid, and you came home!", or "First
   raid, and the vale won? Next one's yours, champ!"
4. Got out:
   - after 0:00: "Out AFTER the clock ran out?! I couldn't look, champ!"
   - 20 seconds or fewer left: "Out with FOUR seconds on the clock?! Ice in
     your veins, champ!"
   - 21 to 30 seconds left: "Out with half a minute to spare? You like it close,
     champ!"
   - a hunter on your tail: "BLUE right on your heels, and you still got out? Ha!"
   - caught one: "Is that a PIKACHU?! Where'd you find that?" (and lines for
     two, and for more)
   - out in 1:30 or less: "In and out in 0:10? Quick work, champ!"
   - otherwise: "Home from MILL SQUARE in one piece? Good going, champ."
5. Lost the team: "A RATTATA got the lot? I won't tell a soul, champ.", "HIKER
   PELL beat you? Shake it off, champ.", or to a hunter, "LORELEI caught you?
   Shake it off, champ." - and to one who has beaten you before, "LORELEI
   again?! Got your number, that one."
6. The clock ran out: "Still down there at 0:00? Rough one, champ."
7. Walked away from a raid: "Never saw you come out last time, champ. Where'd
   you get to?"
8. Before any raid: "Yo! Champ in the making! I'll be right here when you come
   back out."

## Scorecard

Measured by `welcomeHome.mjs` on the same save, over the same six raids.

| Measure | Before | After |
| --- | --- | --- |
| Boxes, spoken to after a raid | 3 to 5 | **1** |
| Words over the six raids | 241 | **54** |
| Different first lines over the six raids | 2 | **6** |
| First lines that name something from the raid | 0 of 6 | **6 of 6** |
| A "!" over him | while he had news | **never** |
| Shows he has something to say | the "!" | **turns to watch you** |

Against the benchmarks, out of 5:

| Benchmark | Before | After | Why |
| --- | --- | --- | --- |
| FireRed's Gym Guide: "Yo! Champ in the making!" at the door, and a cheer once the badge is won | 2 | **4** | He kept the voice, but read out admin. Now he cheers what you did, as the Guide cheers a badge. |
| Hades' Hypnos: a word on every death, and it is about that death | 0 | **4** | Before, his words were never about the raid. Now every one is. Short of 5 because Hypnos has hundreds of lines and he has about twenty. |
| One box, then the moment (`docs/ai-feel/no-advice-lines.md`) | 1 | **5** | Three to five boxes of the board and the next gym are now one line about you. |

## The directions it was picked from

Three simple ways, each a finished still in the game's own dialogue box, beside
what he said that day. Two blind judges, with the names hidden and the order
shuffled, both ranked them B, C, A, today.

| | Still | Why not |
| --- | --- | --- |
| Today | ![](directions/today.png) | The board read aloud, three boxes at a time: "a job dispatcher, and players will mash past him". |
| A. THE TIP | ![](directions/a-the-tip.png) | The most like FireRed's own Gym Guide, but "a type chart with a face": once you know each hunter's lead, he has nothing left to say. |
| **B. WELCOME HOME** | ![](directions/b-welcome-home.png) | Picked. The one a player would tell a friend about. |
| C. GIMME FIVE | ![](directions/c-gimme-five.png) | A high five with no words, the same every time: "fun for about five high-fives and a habit at best after that". |

## How to make them again

Keep a save from a real raid on a test-mode build. A logic build plays it
cheapest:

```
VITE_EPTW_TEST_MODE=1 npx vite build --outDir <logic>/escape-from-pallet-town-web
node tools/playtest/raid.mjs <logic url> --stepped --seed=7 --starter=Charmander --raids=2 --skip-contract --save-out=home.json
```

Then walk it on a pixels build of this branch and of `main`, served with
`python3 -m http.server`:

```
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
node tools/playtest/welcomeHome.mjs <after url> <out> home.json --port=<cdp>
node tools/playtest/welcomeHome.mjs <before url> <out> home.json --port=<cdp> --before
```

On this branch it passes every check. With `--before` it checks nothing and
photographs the same places. The six-raid strips stack the dialogue box from
each raid's picture (`ffmpeg ... crop=912:172:129:575 ... vstack=inputs=6`).
The four direction stills are the board Olly picked from.
