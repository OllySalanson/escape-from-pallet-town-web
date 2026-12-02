# What the softlock picker found on its first night

The softlock picker (`.claude/skills/softlock-picker-playtest/SKILL.md`, then a draft) was run against `main` at `0fc0f041` on 2 Dec 2026. This file is what it found, in the skill's own finding format, so it doubles as the skill's worked example.

| | |
|---|---|
| Build | Test-mode build with real pictures (`VITE_EPTW_TEST_MODE=pixels`), 1280x800 |
| Hands | `tools/playtest/ai-player/act`, one watched WSL Chromium at a time, niceness 19 |
| Session 1, the dry run | 01:16 to 01:39, 23 minutes, 256 actions, 3 raids (2 lost on purpose, 1 extracted) |
| Session 2, confirming the one finding and making it worse | 01:48 to 02:00, 12 minutes, 276 actions, 2 raids lost on purpose |
| Session 3, keeping a save that boots into it | 02:04 to 02:09, 5 minutes |
| Evidence | Pictures in `shots/` (38) and the bootable trap in `saves/`, both beside this file; the action logs were kept outside the repository |

The brief asked for 20 to 30 minutes. Session 1 is that. Sessions 2 and 3 are 17 more minutes, spent on one thing: proving finding 1 three times over and keeping a file that boots into it.

## The short version

- **20 traps tried. 19 held.** The game is hard to trap. Reloading at the worst moment was tried in nine places. Eight came back clean. The ninth is finding 1.
- **One real finding (a TOLL):** lose your first raid, close the tab on the defeat screen, come back, and three things on screen send you to people who cannot help, while the one who can is never named.
- **One thing that is not a trap yet but would turn any future hang into a dead save:** a raid cannot be given up.
- **Two small things:** a stale warning box at 0:00, and the MAP costing raid time when the PACK does not.

---

## Finding 1 - TOLL: lose your first raid, come back later, and the game points at people who cannot help

**Who falls in:** by accident. It takes a first raid lost and a tab closed on the defeat screen, which is when people close games, and which a phone does by itself when it drops a tab.

**Promise broken:** "A player at base can always start a raid, and the screen says how."

**Recipe** (nothing seeded, all by play):

1. NEW GAME. Take any partner off the rail.
2. Jump in. Lose the raid with the partner the only Pokemon. (I chose GROWL every turn against the first Pidgey. A first raid lost to a hunter or the clock is the same state.)
3. While the defeat screen is up, any of its four boxes, before BACK TO THE ARENA: close or reload the tab.
4. Open the game. CONTINUE.

**Inside it:** you stand outside the Raid Arena on FOSSIL AVENUE at (28,21). Your partner is at your heel, grey on the TEAM chip, 0/18. The Pokemon Center is under the cloud. (`shots/31`)

**The situation** - every way out, tried for real:

| Way out | What happened | Picture |
|---|---|---|
| Do what the screen says: the bar offers SPACE on the partner | "CHARMANDER is too worn out to stand up properly... NURSE JOY could help it." | `shots/32` |
| Go to Nurse Joy, 14 tiles south at the cloud's edge | "We lent our MEDICINE BAG to the Mart." "It's still there, in MILLBROOK." She does not heal. | `shots/35`, `36` |
| The team screen: put the partner on the next raid | "Charmander has fainted and cannot fight. Only the Pokemon Center can revive your only Pokemon." | `shots/33` |
| The Pokemon Center | Under the cloud. No way to its door. | `shots/10` |
| YOUR THINGS | Three Potions in the chest and no way to use one at base | `shots/11` |
| FAVOURS | One favour: "MEDICINE BAG for Nurse Joy - MILLBROOK". That is a raid. | `shots/38` |
| The GYM GUIDE, a few tiles away | Ten lines about survey stakes | - |
| CHANGE PARTNER | Honest: "a level 5 starter as hurt as it is now", "Arrives as: Level 5 - 0/19 HP - fainted". Taken: Bulbasaur 0/19, chest untouched. No way out, and no worse. | `shots/34` |
| Reload again | Same state | - |
| The title | CONTINUE, or NEW GAME (ERASES THE SAVE) | - |
| **Walk into the Raid Arena**, five tiles north | "They gave it everything! Here, let me see to them... There - right as rain." 18/18. | `shots/37` |

**Escape and price:** free. Six steps and one line of Oak's. Nothing is lost. The price is that nothing on screen names it, and three things on screen name something else: the partner says Joy, Joy says Millbrook, the team screen says the Pokemon Center. In session 1 the driver spent 18 actions (looks and pictures included) between CONTINUE and the right door.

**Handed over:** a friend opening this save sees their only Pokemon asleep at their heel. They press SPACE, as the bar offers. They are sent to Joy. Joy wants her bag, which is on a raid. The team screen will not let a fainted Pokemon raid. Read together, the screens say: you cannot heal until you raid and you cannot raid until you heal. That is not true, but nothing says so. Most friends will wander back into the arena, because there is nowhere else to go, and be fixed by surprise. The one who believes the screens presses NEW GAME, or closes the game.

**Guard:** `SaveManager.reviveWhileTheCenterIsShut` (`src/game/save/SaveManager.ts:1850`) is the right rule: while the square is under cloud and nobody at home can stand, Oak brings them round for nothing. It is called from one place, on entering the hall (`src/game/scenes/BaseScene.ts:1476`). CONTINUE puts the player outside the hall, so a reload walks round it. The two lines that point the wrong way are `src/game/base/partner.ts:371` and `src/game/hub/deploymentFlow.ts:76`.

**The other side, checked:** with no reload the game holds. BACK TO THE ARENA lands on the rim and Oak's line plays at once. (`shots/29`)

**The same guard's other edge was found first by the veteran hunter tonight** (its report's finding 1, 01:17, kept outside the repository): a returning save with the partner fainted *and somebody else standing*. There the rule's second condition fails, so nobody is revived at all and the partner stays down until the square opens. A fix was briefed on that the same night. What this session adds is the fresh-save recipe, the cause, the free way out, the proof of the other side, and a save that boots into it. They are two edges of one rule and want one fix.

**Smallest fix:** while the square is under cloud, have the partner's line and the team screen's refusal name Oak in the Raid Arena instead of Joy and the Center. (The veteran hunter's proposal, that Joy at the cloud's edge brings a fainted Pokemon round, would close both edges at once and make the partner's line true.)

**Pictures:** before `shots/30`; inside `shots/31`; exits `32`, `35`, `36`, `33`, `10`, `11`, `38`, `34`; after `shots/37`; the side that held `shots/29`.

**Main at:** `0fc0f041`. **Save:** `saves/first-raid-lost-tab-closed.storage.json`. Start with `act start --storage=<that file>`, choose CONTINUE, and you are in it. Booted and checked at 02:08.

---

## Finding 2 - nothing trapped, but there is no hatch: a raid cannot be given up

**What was tried:** Escape in a raid does nothing. PACK says CLOCK STOPPED and has no way out (`shots/21`). The title offers CONTINUE, which goes back into the raid, and NEW GAME, which says ERASES THE SAVE.

**Why it is this way:** on purpose. The top of `src/game/run/raidResume.ts` says a reload used to be "a way out of anything going wrong, a losing fight included, for anybody who pressed F5", and the raid is now written down so that it is not. That works: every reload tonight came back exactly where it was (`shots/23`).

**What it means for this kind of hunt:** a raid ends at an exit, in a lost fight, or on the clock, and the clock stands still in a fight, on a hunter's catch line, in PACK, in TEAM and on Oak's radio. So if a fight or a beat ever hangs, the save boots back into the hang every time, and the only button left is the one that erases everything. No such hang was found tonight. The engine has Struggle and the draw rule, and a fight where I floored the foe's Attack with GROWL still ended. But nothing stands behind those.

**Smallest fix:** when a raid is in flight, a third choice on the title, GIVE UP THE RAID, priced no cheaper than losing it. The settling already exists (`SaveManager.settleAbandonedRaid`). This is the captain's call, because a hatch that is too cheap is the F5 escape back again.

---

## Finding 3 - HELD, with a stale box: "One minute left!" under a clock that says ENRAGED 0:00

**Recipe:** in a raid, be reading something when the clock passes 1:00 (I had the MAP open). Oak's box comes up: "One minute left! At 0:00 the hunters turn ENRAGED, and you've 15 seconds to get out. Head for an exit!" Leave it up.

**What happened:** the clock ran to 0:00 and the 15 seconds ran out under the box. The bar read ENRAGED 0:00 while the box still said one minute and fifteen seconds (`shots/26`). On the next key the hunter spoke and the last stand began (`shots/27`).

**Verdict:** HELD. `WorldScene.makeLastStand` (`src/game/scenes/WorldScene.ts:12067`) waits for an open line on purpose, and its comment names this very box. Nothing is lost: the clock is already out.

**Smallest fix:** put Oak's one-minute box away by itself when the clock reaches 0:00, so the screen never says two different times.

---

## Finding 4 - for the captain's eye: the MAP costs raid time and the PACK does not

Measured in a raid: MAP open, 4:20 to 4:15 in five seconds (`shots/24`). LOOK the same. PACK, TEAM and Oak's radio: the clock stands still. It follows from the code: `WorldScene.advanceRunClock` (`WorldScene.ts:12003`) names the radio as free, the pack and the team pause the raid's scene, and the map and the look do not. It reads oddly at first: the thing a lost player opens is the thing that costs them. But the map shows its own clock in its header, so it is honest, and finding your way is part of the race. No change is proposed. It is here in case it is not what was meant.

---

## What held

Every trap below was built by play and the game came through it. This list is the good news, and it is most of the night.

| # | The trap | What held it | Picture |
|---|---|---|---|
| 1 | New game, no partner chosen: try the rim, the door, the menus | The rim does not answer. Oak calls you back from the door: "Hey! Don't go away yet!" | `01` |
| 2 | Reload before a partner is chosen | Nothing is saved until one is taken. The title says NO SAVED GAME. | - |
| 3 | Reload in the scene after the partner is chosen | Back outside with the partner. *Small price:* BLUE's line and Oak's three lines (what a raid is, the MEDICINE BAG, the vale) were not said; back at the rim it went straight to the jump card. FAVOURS still holds the job. | `02`-`04` |
| 4 | Reload on Oak's first words in a raid | "Back where you left off, with 5:00 on the clock." | `05` |
| 5 | Reload on the extraction's result screen | The cloud bank was earned once, not twice | `16` |
| 6 | Reload as Oak walks you to Joy | Joy at the cloud's edge does it herself: "Oh! Leave CHARMANDER with me!" | `17`, `18` |
| 7 | Reload as the cloud starts to lift | The square is open on return. *Small price:* the reveal is never shown again. | `19`, `20` |
| 8 | Reload on a trainer fight's first line | "The fight picks up where it left off." | `22`, `23` |
| 9 | Reload with a turn's lines still playing | The turn stands as it was resolved: 15/18 against 10/15 | - |
| 10 | Trainer fight: try to run, try a ball, then lose on purpose | No RUN and no BALL, as designed. Losing works. | `22` |
| 11 | Stand in the pump pocket in Mill Square, where the phone hunter was boxed in for 40 seconds | The two walkers move on every two seconds. The partner is not a wall. Not reproduced. | `14`, `15` |
| 12 | Sit with the MAP open until a hunter comes | The map is put away, his line plays, the fight starts | `24`, `25` |
| 13 | Let the clock run out under the MAP and Oak's box | The last stand begins on the next key (finding 3) | `26`, `27` |
| 14 | Stand still for a whole raid | No hunter came in 4:35. At 0:00 LORELEI arrived six seconds into the fifteen. FLEE: RAID LOST is on the menu. | - |
| 15 | Floor the foe's Attack with GROWL until "won't go lower!" | It still chips. The fight ends. | - |
| 16 | Home from a wipe with the square open and only a fainted partner | Joy: "Shall I heal Charmander? It won't cost your next raid a second." | `28` |
| 17 | First raid lost, no reload | Oak revives at the rim at once | `29` |
| 18 | Swap a fainted last partner for another starter | The offer says exactly what you get: 0/19 HP, fainted. The chest is untouched. | `34` |
| 19 | Reload on the defeat screen | The wipe stands, settled once. (It is also step 3 of finding 1.) | `07`, `30` |

## Seen on the way (not softlocks)

- Joy's thought bubble hides the player standing in front of her. (`shots/35`)
- Oak's revive line, when it plays at the hall's doorway, has nobody on screen to say it and sits over the room's name plate. At the rim, with Oak beside you, it reads fine. (`shots/37` against `shots/29`)
- In YOUR THINGS a fainted Pokemon is drawn in full colour. Only the empty HP bar says it is down, while the TEAM chip on the bar greys it. (`shots/33`)
- The swap screen's "with no supplies" reads as if the chest will be emptied. It was not: three Potions, two Poke Balls and the Satchel stayed. (Already reworded on `main` at `bcd2b996`, which landed during this write-up.)
- The driver's HINT line can be stale. Twice it reported something the picture did not show. Believe the picture.

## What tonight's other hunters would not have found, and why

Tonight's five hunters (fresh desktop, fresh phone, menus and battles, vale screens, veteran) judge by eye. They take pictures, compare them with the design skill, and rank what would stop a new friend enjoying the game. That is the right job for them. None of their five reports contains the word softlock, and none reloaded on purpose.

- **The veteran hunter did see the wrong pointer**, on old saves loaded by hand, and deserves the credit for it. It concluded the player "must raid without their partner". This method read the rule first, so it knew where the rule's edges were, found the same hole from a brand-new save by ordinary play, and found the free way out that the screens do not mention.
- **Nobody else knows the eight reloads are safe.** That is only learned by reloading at the worst moment and looking.
- **Nobody else lost on purpose**, so nobody else stood where a losing player stands.
- **Nobody else asked what happens if a raid hangs.** The answer is a property of two features together (raid resume, and no way to give up), which no single screenshot shows.
- **The menus hunter saw "One minute left!" at 0:16** and put it down to its own stepping. Read against `makeLastStand`, it is the game's own behaviour and repeatable.
