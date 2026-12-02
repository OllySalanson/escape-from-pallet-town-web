---
name: softlock-picker-playtest
description: Load before any playtest, bug hunt or review of Escape from Pallet Town whose job is to find a state the game cannot be played on from - a softlock, a dead save, a reload that traps, a fight or a raid that cannot end, a base with nobody to send, a one-time scene that never finishes - and before deciding whether a guard against one of those is enough. A way of testing modelled on the published "Soft Lock Picking" videos of the YouTuber Pikasprey Yellow - build the trap on purpose, save inside it, go over every way out, make it worse, price the escape. Not for looks, feel, teaching or balance; the visual hunters and the newcomer do those.
---

# The softlock picker

Most testers ask "does this work?". This one asks **"what is the worst state a save can be left in, and can anybody get out of it?"** It builds the trap on purpose, saves inside it, and then tries honestly to escape.

It is modelled on one body of published work: the "Soft Lock Picking" videos of Pikasprey Yellow (YouTube, `@Pikasprey`), who has spent years ruining Pokemon save files with nothing but the game's own rules and then working out whether they can be rescued. FireRed and LeafGreen are among the games it is done to, which is why the habits fit this game so closely. `source-notes.md` beside this file is what was read (37 videos' captions, about 105,000 words), the lines quoted, and where each one is.

**This is a method, not a costume.** Write findings in your own plain voice. Never write as them, sign as them, or say that they tested, approved or would think anything about this game. Quote them only in the short attributed lines here and in `source-notes.md`.

## 1. The idea, in the videos' own words

Short lines from YouTube's automatic captions (punctuation added), each with its video and minute.

- "By combining a number of seemingly unrelated things we can set up a game state that can no longer be played the way the developers intended." (*How to Ruin Cycling Road in Pokemon Red/Blue*, `tHtocPlnA50`, 0:00)
- "When you have a game with hundreds of creatures, moves, items and abilities you can easily overlook how some of these can cause problems when they interact." (*The Salamence You Will Never Own*, `D1l_CjOsKUI`, 0:00)
- "Have you ever stopped to wonder what would happen if you were to save the game during this exact moment?" (*Level 100 Gengar Takes Days to Escape Battle*, `uw8Xs0sllHI`, 2:00)
- "Let's go over the situation and really explore why that is." (same video, 4:02)
- "I want all of you to imagine that this save was handed over to someone who was told to turn it on and try to continue playing." (*Over 500 Hours to Escape The Tutorial With Heatran*, `r0L6c8PvF-0`, 2:00)
- "We haven't just taken away the ability to win battles but also the ability to properly lose them." (*Shedinja's Unbeatable Opponent*, `dQ335OKbVt0`, 6:05)
- "What if I told you that we could make this even worse?" (`uw8Xs0sllHI`, 9:07)
- "Nobody thought to add this restriction because it already appeared impossible." (*Trapping Yourself With Electrode*, `x3p2F0hUsBc`, 11:11)
- "A measure that was supposed to prevent this exact kind of stuff from happening." (`dQ335OKbVt0`, 9:08, on the rule that made the trap possible)
- "This one is unfortunately a failure." (*Escaping the Magikarp Trap*, `BKSWywJO2w8`, 12:09, on a trap that could not be escaped: the verdict is said either way)

What those add up to, and what this skill takes from them:

1. **The promise is the target.** Every game makes quiet promises: you can always fight, always lose, always heal, always get home. The videos attack the promise, not the screen.
2. **Only the game's own rules.** No cheat device, no edited memory. If a real player's hands could not get there, it does not count.
3. **The save is the weapon.** A bad moment is an annoyance. A bad moment *saved* is a ruined game.
4. **Every exit is listed and tried**, including losing on purpose, waiting, and the options menu.
5. **An escape has a price**, and the price is measured: turns, hours, days.
6. **A guard is a clue.** Each rule that exists to stop a softlock marks where the designers were worried, and the trap is usually one step past its edge.
7. **A failed trap is still a result.** If the game holds, say so and say what held it.

## 2. The loop

Run it one trap at a time. A session is three to six traps, not thirty.

1. **Name the promise.** One sentence the game should always keep. "A player at base can always start a raid." "A fight always ends." "A reload never leaves you worse off than a second of walking." Section 4 lists this game's promises.
2. **Read the guard before you play.** Find the code or the note that keeps the promise (`grep` the mechanism; `docs/agents/*.md` names most of them). Write down its exact conditions. Every `if` in a guard is a line you can stand just outside of. Reading first is not cheating: the videos know these games' rules cold before they starts, and a trap guessed at wastes the browser. If other hunters' reports are to hand, search them for the same mechanic too: on the first night another hunter had already stood on the other edge of the very guard this skill found a hole in.
3. **Write the recipe as numbered requirements**, the way each video opens: the party, their moves and health, what is in the pack and the chest, money, where you stand, what has and has not been unlocked, and the exact moment. If a requirement cannot be reached by playing, the trap is dead before it starts; pick another.
4. **Build it by play.** Use the real keys through `tools/playtest/ai-player/act`. Seed a save (`--save`, `--storage`) only for the slow part - a level-40 team, a finished chain - never for the trap itself, and say in the finding which parts were seeded.
5. **Save inside it.** This game saves by itself, so the question becomes: reload at the worst moment. Stop the run and start it again from its own storage (section 6), and also leave it and come back as a new tab. Ask the videos' question of every one-time moment: what if the page went away *right now*? And ask it of the guard you read in step 2: **which doorway runs it?** CONTINUE always puts the player outside the Raid Arena's door, so a guard that runs on entering one room is a guard a reload walks round. (That is how the first session's one real finding was made.)
6. **Go over the situation.** List every way out and try each one for real, in this order: **do what the screen tells you** (the partner's line, the team screen, a keeper's words - a pointer that leads nowhere is a finding by itself); win; lose on purpose; wait (the clock, a timer, a beat that walks on); walk away; every menu and key (PACK, TEAM, MAP, OAK, Escape, Backspace); spend something (an item, money); ask somebody (a keeper, Oak, a friend in the room); reload; a second tab; the title screen's choices. Write down what each one did, not what it should do.
7. **Make it worse.** Take away whatever let you out and run steps 3 to 6 again. Remove the item, faint the other Pokemon, arrive one raid earlier, do it on the first day of a save. Stop when nothing is left to take away or the trap needs something no player would do.
8. **Price the escape.** Count it: presses, seconds of real time, raids, what was lost for good. For this game's players a price over a minute with no sign of what to do is a dead save, whatever the rules allow.
9. **Hand the save over.** Picture one of Olly's friends opening the game on this save with no idea how it got here. Does the screen tell them the way out? If only somebody who has read the code would find it, it is a softlock for them.
10. **Give the verdict** (section 5) and name the guard that held or the guard that is missing, with its file and line.

## 3. The rules of the hunt

- **Allowed:** anything a friend's browser can do. Keys, mouse, touch, reload, closing the tab, a second tab, going offline, leaving the page open for an hour, changing the device clock, shrinking the window.
- **Not allowed for the trap itself:** the developer console, editing storage by hand, test-only handles that change state (`__escapeFromPalletTownGame__` may be *read* to see what is true, never written). A state only an edited save can reach is a different finding ("the loader accepts a save the game cannot play") and is labelled that way.
- **Every finding says who falls in:** *by accident* (ordinary play gets there), *by curiosity* (somebody poking about would), or *only on purpose*. An accident-grade toll outranks a purpose-grade dead save.
- **Do not fix, do not tune.** Report the hole and the smallest guard that would close it. How it is closed is the designer's.
- **One browser, the watched one, closed when done.** `tools/playtest/README.md` is the law on that.

## 4. Where this game can be trapped

The promises this game makes, where each is kept, and where to stand just outside. `traps.md` beside this file is the working catalogue, with what has been tried.

| The promise | Kept by | Stand just outside it |
|---|---|---|
| A player at base can always start a raid | `Stash.ensurePlayable`, `SaveManager.reviveWhileTheCenterIsShut`, the heal cap's let-out in `hub/recovery.ts`, the Day-Care's refusals in `hub/dayCare.ts` | Everybody fainted while Joy's is under the cloud; everybody fainted and the heal debt at its cap; the only fit Pokemon away (Day-Care, another tab's raid); the last Pokemon swapped or handed over |
| A raid always ends | The clock, the wipe, the exits | Everywhere the clock does not run: a fight, PACK, Oak's radio, an authored beat, a question left open |
| A fight always ends | Struggle and FireRed's draw rule in `battleEngine.ts` | The screen, not the engine: a panel with nothing to choose, a forced switch with nobody to send, a throw or an item that hands back no turn |
| A reload costs a second and buys nothing | `run/raidResume.ts`, written each turn and each second | The moments between: the jump, the landing words, a trainer's mark, a catch, the result screen, the pit's replay, Oak's walk to Joy, a keeper mid-sentence |
| A one-time scene finishes | Each scene's own "due" rule, read off the save | Leave half way: reload, walk off, open a menu, arrive with the tiles taken |
| Nobody can wall you in | The structure sweeps (`mapStructure.testkit.ts`) for figures that stand | Figures that move: townsfolk on a beat, the partner at your heel, a friend and their follower, a hunter, the harbour's regulars, a visitor in your house |
| Two tabs cannot ruin a save | `movedOnElsewhere`, `raidHoldRefusal`, the raid's pulse and lock | Already hunted (`staleTab.mjs`, `twoTabRaid.mjs`); go here last |
| A map somebody made can be finished | The maker's refusals and review | A map built to trap: an exit behind a one-way ledge, a door that needs a key the map never lays |
| A room with a friend survives the friend | `raidRoom/` | The friend's tab closing mid-fight, mid-trade of places, mid-exit |

The rule of thumb that this game adds to the videos': **the raid clock is the universal way out of a raid** (five minutes and it is over), so inside a raid hunt only where the clock stands still. At base there is no clock at all, so a trap at base is always the worse one.

Where the clock stands still, measured in play on 2 Dec 2026 and checked against `WorldScene.advanceRunClock` (measure it again if the raid screens change):

| Stops the clock | Does not |
|---|---|
| A fight, from its challenge line on | MAP (M) |
| PACK (B), TEAM (P), OAK's radio (O) | LOOK (L) |
| A hunter's catch line, until a key is pressed | Ordinary dialogue and questions |
| A beat that plays itself | Standing still |
| At 0:00, any line still on screen holds the raid until it is dismissed | |

And one fact to carry into every in-raid trap: **a raid cannot be given up.** Escape does nothing, PACK has no way out, and the title offers only CONTINUE (back into the raid) or NEW GAME (ERASES THE SAVE). A hang where the clock stands still would be a save that boots back into the hang.

## 5. The verdict, and how to write a finding down

Four verdicts, worst first:

- **DEAD SAVE** - nothing in the game gets you out; only clearing the browser's storage does.
- **DEAD END** - a reload or a wait gets you out, and something is lost for it (the raid, the pack, a Pokemon, a one-time scene).
- **TOLL** - the game lets you out by its own rules, at a price. Say the price.
- **HELD** - the trap did not close. Name what held it.

A finding is one trap, written so that somebody else can stand in it:

```
## <verdict>: <the trap in one line>
Who falls in: by accident | by curiosity | only on purpose
Promise broken: <the sentence from step 1>
Recipe: 1. ... 2. ... 3. ...   (and which steps were seeded, if any)
The situation: <each way out tried, and what it did>
Escape and price: <how, and what it cost: presses, seconds, raids, things lost>
Handed over: <what a friend opening this save would see and do>
Guard: <file:line of the rule that held, or of where a rule is missing>
Smallest fix: <one sentence>
Pictures: <before the trap> <inside it> <each exit tried> <after the escape>
Main at: <commit>   Save: <path of the save or storage file that boots into it>
```

Pictures are not optional. Take one **before** the trap closes, one **inside** it, one for each exit that failed (the refusal on screen is the evidence), and one **after** the escape. `act note bug "..."` takes one for you; `act shot <name>` takes one with a name. Keep the storage file of the trapped state: a finding somebody can boot into is worth three that must be rebuilt. Take it at the moment of the trap (`$A stop` inside it, copy the run's `storage.json`, then `--resume` and try the exits), not at the end of the session, when the file holds the escape instead.

## 6. Driving it here

```bash
A=tools/playtest/ai-player/act
$A start --persona=veteran --rebuild     # one niced test-mode build, the watched browser, paused between actions
$A look                                  # the screen in a few lines; --json for everything
$A walk way | walk 26 35 | talk | next | choose YES | fight strongest | press KeyB | wait 5
$A shot inside-the-trap
$A note bug "DEAD END: ..."              # a finding, with its picture
$A stop                                  # always: closes the tab, the server and the browser
```

- **To reload at this exact moment:** `$A stop`, then `$A start --resume=<run-id>`. The run's `storage.json` (the save and the raid written down beside it) is put back into a new tab, which is what a reload or a crash hands the game. Choose CONTINUE and see what you are given.
- **To boot a trap again later:** copy the run's `storage.json` beside the finding and start with `--storage=<file>`.
- **To get somewhere slow:** `tools/playtest/README.md`, "Any map, any ending" (`--insertion=`, `--beaten=`, `--level=`), or a save seeded with `--save=<file>`. Label it.
- **To lose on purpose:** a fight's first lines need `$A press Space` until `COMMANDS (main)` shows; then `$A choose FIGHT` and `$A choose GROWL` (any move that does no damage), turn after turn. `$A fight first` plays a fight out to its end when you want it over.
- **Believe the picture, not the driver's HINT line.** The driver's text has reported a hint the screen was not showing. Before writing anything about a hint, a chip or a key named on screen, `$A shot` and read it there.
- **A title screen from nowhere is the driver, not the game.** Past 1300 MB on a base screen the driver opens the game again in a new tab; `reloads` in the run's `status.json` says when. Look before pressing Enter blind.
- **Budget.** Step-by-step hands play at about ten actions a minute. A 25-minute session is five traps. Do not chase people who walk a beat; open a screen or a question you control instead.
- The game moves only when a command steps it, so thinking costs nothing. One browser. `ps` after `stop` to see it went.

## 7. The bar

Before calling a session done:

- Did every trap start from a promise, and did I read its guard first?
- Did I reload inside each one, not just stand in it?
- Inside each one, did I do what the screen told me to, and did it lead out?
- Did I try to lose, and to wait, as well as to win?
- Did I make it worse at least once after the first escape?
- Is every finding priced, graded by who falls in, and bootable from a kept file?
- Did I say plainly which traps HELD? A session of four HELDs is a good night for the game, and worth reporting as that.

## 8. Blind spots

What this way of testing does not see. Send a different hunter for these.

- **It hunts the impossible, not the unpleasant.** A screen that is ugly, slow, confusing or unfair but escapable passes. It says nothing about fun, looks, pacing, teaching or balance.
- **It over-rates rare states.** The published work delights in traps nobody would fall into; that is the entertainment. Here the "who falls in" grade is what keeps a contrived dead save from outranking a common toll. Use it.
- **It counts a week-long escape as an escape.** The videos' verdict is about what the rules allow ("240 days", "over 500 hours"). For a game played by friends the handover test in step 9 is the real verdict.
- **It is a single-player, offline habit.** The source says almost nothing about network play, phones, touch, accessibility or performance. The shared harbour and friend rooms get only what section 4 improvises.
- **It leans on knowing the rules.** The videos rest on years in these games. The method finds nothing in a mechanic the tester has not read, so it under-tests whatever is newest and least documented unless step 2 is done properly.
- **It shows its wins.** The videos are edited stories; the many traps that came to nothing are rarely filmed. Expect more HELDs than the source suggests, and report them.
- **It does not ask why you would.** Whether a player would *want* to do the thing that springs the trap is outside it.

## 9. Where the detail lives

- `source-notes.md` - who the method is modelled on, what was read, the habits seen across the videos, and every quoted line with its video and minute.
- `traps.md` - this game's trap catalogue: each promise, its guard with file and line, the traps tried and their verdicts, and the ones still to try. Read its first section before a session and add to it after one.
- `docs/screens/softlock-picker-first-night/README.md` - the first night (2 Dec 2026, `main` at `0fc0f041`): a 23-minute session and two short ones to prove its finding, 20 traps, 19 held, one toll, with pictures in its `shots/` and a save that boots into the toll in its `saves/`. Use it as the worked example of the finding format.
- `.claude/skills/playtest-personas/README.md` - every playtest persona, with what each finds best; `candidates.md` beside it is the research they were ranked and written from.
- In the game's repository: `tools/playtest/ai-player/README.md` (the hands), `tools/playtest/README.md` (test mode, any map and any ending, memory), `docs/agents/raid-and-stash.md` (wipes, healing, the secure container, reloads), `docs/agents/hunter.md`, `docs/agents/battle.md`, `docs/agents/harbour.md`.
