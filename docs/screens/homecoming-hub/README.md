# Home from a raid, the yard is yours

**When** the player comes out of THE RAID ARENA's door home from a raid, **the player feels** the harbour is theirs to walk and Oak is coming with them, **and tells a friend** "I came home and took JOY her bag back myself, with Oak tagging along".

## The problem

Round 7 of the first-session critic (9 Dec 2026) replayed the opening on #1759, which had put Oak's walks on the player's own feet. Its fresh-eyes judge still called the homecoming "an escort, not a hub": Oak said where they were going at the rail, led them out of the hall and down the avenue to JOY, and later on to the POLICEMAN, with the player a step behind him. Firstmate's call on `homecoming-hub` was option B: home, the player has their feet at THE RAID ARENA's door, the keeper whose thing came home waits at their shore under the yard's chevron, Oak says his one line at the door and walks over to stand with them rather than taking them, and the captain's 6 Dec beats, lines and order stay exactly as scripted.

## The change

- **The hall sends them out without a word.** Home from a raid with a keeper waiting, Oak no longer speaks at the rail; the hall's door takes the player straight out into the yard.
- **Oak's one line is said at the door, beside them.** Out of THE RAID ARENA, Oak stands at the player's side, not in front of them, and says who is waiting: "Let's get CHARMANDER to JOY!", or after raid 2 "The BOLTHOLE KEY! Let's give it back.". "Follow me!" is cut from his line, since he no longer leads; no words are new.
- **Oak comes along; he does not lead.** He sets off for his place in the line once the player steps, or 0.9 seconds after if they stand, so a player who goes at once is ahead of him and one who stands sees him walk over. The chevron stands over where they are to stand.
- **The yard is theirs on the way.** Its doors open, and its lists work. Back out of a room, Oak is waiting in his place with the chevron over theirs, and a reload finds him beside the keeper too. Walked back into the hall, nobody takes them anywhere, and Oak is not at the rail: there is one of him.
- **Unchanged:** every beat, line and order of the captain's script, the ribbon stamped as now, JOY taking them in, and Oak's walk to JOY's door when the partner comes home fainted.

| Before | After |
|---|---|
| ![](before-the-hall.png) | ![](after-at-the-door.png) |
| Home from raid 1, Oak says where they are going at the hall's rail, then leads them out. | No word in the hall: out at THE RAID ARENA's door, Oak says it standing beside them. |
| ![](before-out-the-door.png) | ![](after-out-the-door.png) |
| Out of the door, Oak is four tiles down the runner ahead of them. | Oak stands at their side, and the chevron at the screen's foot points down the avenue to JOY. |
| ![](before-the-key.png) | ![](after-the-key.png) |
| Home from raid 2, the BOLTHOLE KEY line at the rail. | The same line, out at the door with Oak beside them. |
| | ![](after-back-out-of-her-center.png) |
| | On the way to the POLICEMAN, back into JOY's Center and out again: the chevron at the right edge points on to him, and Oak, at the edge, is waiting in his place. CHARMANDER comes out on their first step, as it does through every door. |

## Timings

Game seconds from `firstRaid.mjs`'s timeline, one play of each side (main at 476c69d77, this branch at a1733187f), the same drivers on both:

| | Before | After |
|---|---|---|
| Home to the harbour: the hall's first beat to out in the yard | 17.4s, 3 presses | 15.6s, 2 presses |
| BLUE's last line to JOY's first | 8.5s, 5 presses: Oak's line in the hall, then 3 runs of keys behind him | 8.4s, 4 presses: Oak's line at the door, then 2 runs of keys |
| "The POLICEMAN wants a word. This way!" to the POLICEMAN's first line | 5.9s, 6 presses: 5 runs of keys | 4.6s, 3 presses: 2 runs of keys |
| Oak's tour: out in the yard to free | 51.9s, 24 presses | 52.1s, 21 presses (Oak's line now said here) |
| The whole homecoming, hall to free | 69.3s, 27 presses | 67.7s, 23 presses |

The homecoming is about the same length, 1.6 seconds and 4 presses shorter. What moved is who leads: the player is out of the hall a word sooner, walks to each keeper by the straightest way rather than behind Oak, and arrives in fewer runs of keys. `oaksTour.mjs --mission=2` played the second homecoming on both sides, every line word for word the same and its 17 checks passing on each.

## How it was made

Every picture is the game at 1200x768, the drivers' window for pictures judged by eye (`PIXEL_WINDOW`, the stage at 3x). `tools/playtest/firstRaid.mjs --catch --try-the-ride --home --shots` on a test-mode build of each side: the hall is `50-home-said` before and `52-home-said` after, out of the door `52-home-with-oak` before and `53-home-with-oak` after. The key line is `oaksTour.mjs --mission=2`'s `02-said-2` before and `03-said-2` after. On the after side, `oakToJoy.mjs` walks the first homecoming step by step and goes back into JOY's Center on the way to the POLICEMAN (`after-back-out-of-her-center` is its `14-oak-waits-by-the-policeman`), and `oaksTour.mjs --mission=3` and `--mission=3 --own-way` play Oak's short walk and ESC off it. Every driver that plays a homecoming follows the chevron as a player does (`tools/playtest/followTheWay.mjs`); it now counts each run of keys from where the last step of the run before lands, and waits where it stands while JOY and Oak hold the only way to her door, as a person would.
