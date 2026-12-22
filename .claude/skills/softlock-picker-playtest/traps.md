# The trap catalogue for Escape from Pallet Town

The working list behind `SKILL.md` section 4: each promise the game makes, the guard that keeps it, the traps tried against it with their verdicts, and the ones nobody has tried yet. Add to it after every session. Verdicts are the skill's four: DEAD SAVE, DEAD END, TOLL, HELD.

File and line references are to `main` at `0fc0f041` (2 Dec 2026). Lines drift; the function names do not.

## What the first session learned about hunting here

- **CONTINUE always puts the player outside the Raid Arena's door**, on FOSSIL AVENUE at (28,21) facing up, whatever screen they left from. So a guard that runs when a particular room is entered is a guard a reload walks round. Ask of every guard: *which doorway runs it, and where does CONTINUE put me?*
- **Follow the game's own pointer.** Inside a trap, do exactly what the screen says to do (the partner's line, the team screen, a keeper's words). The one real finding of the first session was a pointer that led to somebody who could not help.
- **Know which screens stop the raid clock.** Measured on 2 Dec 2026: PACK (B), TEAM (P) and OAK (O) stop it; MAP (M) and LOOK (L) do not; a fight stops it; a hunter's catch line stops it until a key is pressed; at 0:00 an open line of dialogue holds the raid until it is dismissed. A trap inside a raid is only permanent where the clock stands still.
- **There is no way to give a raid up.** Escape does nothing in a raid and PACK offers no way out. A raid ends at an exit, in a lost fight, or on the clock, and the clock does not run in a fight. The title offers only CONTINUE (back into the raid) and NEW GAME (ERASES THE SAVE). So any hang inside a fight or a beat would be a save that boots back into it every time.
- **The driver reloads the tab itself** once the browser passes 1300 MB on a base screen. A title screen appearing from nowhere is that, not the game: check `reloads` in the run's `status.json` before writing it down.
- **Chasing people who walk a beat is slow with step-by-step hands.** Use a modal you control (an overlay, a question you opened) rather than one that depends on catching a walker.
- **Keep the save at the moment of the trap.** `act stop` inside it and copy the run's `storage.json` then, before trying the exits. The first session forgot, and had to build the trap a third time to have a file that boots into it (`docs/screens/softlock-picker-first-night/saves/`).
- **Believe the picture, not the driver's HINT line.** Twice the driver's text reported a hint the screen was not showing (`[ESC] SKIP` through the whole rail scene; a bar without THINGS and TEAM). Take a picture before writing anything about a hint or a chip.
- **A reload inside a fight forgets stat stages on both sides** (`run/raidResume.ts` says so). Not a trap. One for the exploit hunter.

## 1. "A player at base can always start a raid"

Guards:
- `Stash.ensurePlayable` (`src/game/stash/Stash.ts:545`) - an empty vault is given a fresh level 5 starter and the minimum kit. A Pokemon at the Day-Care does not count as in the vault.
- `SaveManager.reviveWhileTheCenterIsShut` (`src/game/save/SaveManager.ts:1850`) - while the square is under cloud, a team with nobody standing is brought round by Oak for nothing. Called from one place: entering the hall (`src/game/scenes/BaseScene.ts:1476`).
- `SaveManager.healAtTheShore` (`SaveManager.ts:1870`) - Joy at the cloud's edge heals everybody, but only while Oak's walk is due (`oakEscortDue`, `src/game/base/oakEscort.ts:22`).
- `isRecoveryHeldBack` (`src/game/hub/recovery.ts:155`) - the heal debt's cap holds a treatment back *unless nobody at base can raid*.
- `dayCareRefusal` (`src/game/hub/dayCare.ts:157`) - he will not take the only Pokemon, a fainted one, or the last one standing.
- `Stash.applyWipeLoss` (`Stash.ts:717`) - a wipe never takes the partner.

Tried:

| Trap | Verdict | Session |
|---|---|---|
| New game, no partner chosen: jump, leave by the door, open the menus | HELD - the rim does not answer, Oak calls you back from the door ("Hey! Don't go away yet!") | 2 Dec 2026 |
| New game, reload before a partner is chosen | HELD - nothing is saved until a partner is taken; the title says NO SAVED GAME | 2 Dec 2026 |
| First raid lost with the partner fainted, then come back later (reload), Centre under cloud | **TOLL, by accident** - the game says "NURSE JOY could help it" and "Only the Pokemon Center can revive your only Pokemon"; Joy asks for her bag and the Centre is under cloud; the real way out is Oak, inside the hall, and nothing says so (`docs/screens/softlock-picker-first-night/README.md`, finding 1). Built three times; `docs/screens/softlock-picker-first-night/saves/first-raid-lost-tab-closed.storage.json` boots into it | 2 Dec 2026 |
| The same, with no reload | HELD - BACK TO THE ARENA lands on the rim and Oak brings the partner round at once | 2 Dec 2026 |
| Inside that trap, swap the fainted last partner (CHANGE PARTNER, `src/game/scenes/HubScene.ts:3479`) | HELD - the offer says "as hurt as it is now" and shows "Arrives as: Level 5 - 0/19 HP - fainted"; the chest keeps its supplies; Oak in the hall brings the new one round | 2 Dec 2026 |
| Home from a wipe with the square open and only the partner | HELD - Joy: "Shall I heal Charmander? It won't cost your next raid a second." | 2 Dec 2026 |
| First raid lost on the clock, reload on the line-up (`main` at `8759c9aba`) | HELD - CONTINUE shows the gold chevron over the Arena door; in the hall Oak brings the partner round; the rim offers mission 1 again with the Pidgey and two balls. The 2 Dec toll above is closed (`docs/screens/softlock-picker-missions/`) | 6 Dec 2026 |
| Mission 2 lost with everybody fainted, square open, reload during Oak's walk to Joy | HELD - nothing on the avenue points anywhere, but the rim refuses with "NOBODY CAN JUMP YET: ... Joy can revive them, out of the door and across the yard", and Joy heals both for nothing. About 20 s of walking. `docs/screens/softlock-picker-missions/saves/mission-2-lost-everybody-fainted.storage.json` boots into it | 6 Dec 2026 |
| The same on a save whose mission 1 was won first try (two raids begun, so the yard's chevron still shows) | **TOLL, by accident** - CONTINUE showed the gold chevron over THE RAID ARENA's door, and its rim only refused. Fixed the same night: while nobody at base can fight and the Center is open, the chevron stands over Joy's door (`yardWayMarkDoor`, `docs/screens/way-to-joy/`) | 6 Dec 2026 |
| Partner fainted, somebody else standing, Centre under cloud (a returning save) | Found by the veteran hunter of the same night, not this skill (its report is kept outside the repository): nobody is revived, because the rule asks for nobody standing; the partner stays down until the square opens. The same guard's other edge. A fix worker was briefed on it the same night | 2 Dec 2026 |

Not tried yet:
- Partner fainted, one weak second Pokemon standing, heal debt at its cap, square open: Joy says "raid first", so the only way on is a raid of 40 seconds or more with the weak one. Price it.
- The partner left at the Day-Care, every other Pokemon lost in a wipe: does the fresh starter from `ensurePlayable` become a second partner, and what does the Day-Care hand back?
- Everybody fainted *and* the only fit Pokemon out on a raid in another tab.
- Bill's barter and the Trader: can the last fit Pokemon be handed over?
- After whatever fix lands for the two rows above: build both again and boot the kept save.

## 2. "A raid always ends"

Guards: the raid clock (`RAID_DURATION_MS`), the enrage and last stand (`WorldScene.makeLastStand`, `src/game/scenes/WorldScene.ts:12067`), the exits, the wipe.

Tried:

| Trap | Verdict | Session |
|---|---|---|
| Look for a way to give the raid up (Escape, PACK) | None exists. Not a trap by itself; see the note above on what it means for any future hang | 2 Dec 2026 |
| Stand still with the MAP open until the hunter comes | HELD - the map is put away, the hunter's line plays, the fight starts | 2 Dec 2026 |
| Let the clock reach 0:00 with the MAP open | HELD - Oak's one-minute line is raised over it; at 0:00 the raid is held while the line is up, then the last stand begins. The box still says "One minute left!" under a HUD that says ENRAGED 0:00 (`docs/screens/softlock-picker-first-night/README.md`, finding 3) | 2 Dec 2026 |
| Stand in the pump pocket in Mill Square, (89,162) and (89,163), with the two walkers round it | HELD - they move on every two seconds or so and the partner at your heel is not a wall. The phone hunter's 40 seconds was not reproduced | 2 Dec 2026 |
| Stand still on the landing tile for a whole raid (a save's second raid) | HELD - no hunter came in 4:35; at 0:00 LORELEI arrived six seconds into the fifteen, and the last stand's menu has FLEE: RAID LOST | 2 Dec 2026 |
| The same on a save's *first* raid, nothing touched | HELD - Oak speaks at 0:50 and 0:37; at 0:00 BLUE walks up with 0:11 of the fifteen left, his L8 SQUIRTLE against a L5 starter, FLEE: RAID LOST on the menu | 6 Dec 2026 |
| Give the raid up: FLEE: RAID LOST at the last stand, the mission's BOLTHOLE KEY in the pack | HELD - "That cost 40s, the last of the clock.", then the clock's wipe: the team HELD and home standing at the rim, the key WAITS where they fell, the kit TAKEN | 6 Dec 2026 |
| A search left open (MEOWTH'S HOARD) from 4:00 to 0:00 | HELD - the clock runs while searching; at 0:00 the search is put away under BLUE's line, which holds the raid until a key, and the last stand follows | 6 Dec 2026 |

Not tried yet:
- A question left open (a trainer's CHALLENGE / BACK AWAY, the racer's) as the clock reaches 0:00.
- A trainer's walk-up with its lane blocked by a townsperson or the partner: does the beat wait for ever with the clock stopped?
- A search bar running at 0:00; a catch's nickname box at 0:00; a ledge hop at 0:00.
- The friend room: the friend's tab closing during the other player's last stand.

## 3. "A fight always ends"

Guards: Struggle (`mustStruggle`) and FireRed's draw rule (`outcomeOf`) in `src/game/pokemon/battle/battleEngine.ts`; an enemy pays PP too, so both sides reach Struggle.

Tried:

| Trap | Verdict | Session |
|---|---|---|
| Trainer fight: try RUN, try BALL | HELD as designed - the menu is FIGHT / POKeMON / ITEM only | 2 Dec 2026 |
| Hunter fight | FLEE -40s is on the menu; in the last stand it reads FLEE: RAID LOST | 2 Dec 2026 |
| Lose on purpose with a status move only | Works: a new player can always "properly lose" | 2 Dec 2026 |
| Floor the foe's Attack with GROWL until "won't go lower!", hoping it can no longer hurt | HELD - it still chips, and a critical hit ignores the drop; the fight ends | 2 Dec 2026 |
| Mission 2's MEOWTH guard: partner GROWLs out, then the Pidgey | The Pidgey knows only TACKLE, so a team of the partner and the first catch cannot lose by status moves alone; RUN (35%) is the other way out and worked first time, the bar then saying SPACE FIGHT MEOWTH LV 3. Not a trap | 6 Dec 2026 |

Not tried yet:
- Two Pokemon that cannot hurt each other (Normal moves against a Ghost that has only Ghost moves): count the turns to Struggle and price it.
- A forced switch with nobody to send; the double battle with one side down; a ball thrown with the pack full.
- The last PP spent and the menu before Struggle is offered.

## 4. "A reload costs a second and buys nothing"

Guard: `src/game/run/raidResume.ts` - the raid is written about once a second, each turn as it is resolved, and when the page is hidden.

Tried (each by stopping the run and starting it again from its own storage):

| Reloaded at | What CONTINUE gave | Verdict |
|---|---|---|
| The scene after a partner is chosen | Outside the hall with the partner; the rest of the scene is skipped, as ESC would skip it | HELD |
| Oak's first words on landing | "Back where you left off, with 5:00 on the clock." | HELD |
| The defeat line-up | Base, with the wipe already settled once | HELD |
| The extraction's result screen | Base, the cloud bank already earned | HELD |
| A trainer fight's first line | "The fight picks up where it left off." | HELD |
| A turn's lines still playing | The turn stands as it was resolved: 15/18 against 10/15 | HELD |
| The first raid's ball wobbling ("1...") | The Pidgey in the team, but the compass said CATCH THE PIDGEY at an empty tile until 0:30 left (3 Dec 2026) | DEAD END at worst; fixed by settling the catch on taking the raid up |
| A throw before its roll | Back in the fight, the ball spent and the Pidgey's turn taken | HELD |
| BLUE's challenge picture, or his walk-up | Into the fight; the picture is skipped by design | HELD |
| The pit's replay, the first homecoming | Outside the Arena; Oak's walk to Joy still starts in the hall | HELD |
| JUMP IN pressed, stopped as soon as possible | "Back where you left off, with 5:00 on the clock." The stepped hands had already landed by the stop, so a reload in the air is still untried (6 Dec 2026) | HELD |
| Walked back onto the lost bag (YOUR THINGS) beside MEOWTH'S HOARD, where the last raid fell | **TOLL, by accident** - the guard's fight took the step that opens a bag, so after it the player stood on the bag unopened: the compass said BOLTHOLE KEY: HERE and SPACE answered nothing, through a reload too; only a step off and back on opened it. Fixed the same night: a never-opened bag underfoot opens on standing still (`WorldScene.openBagNeverOpenedUnderfoot`, `docs/screens/bag-underfoot/`, whose save boots into it) (6 Dec 2026) | TOLL |
| Key home, reload as Oak says "The BOLTHOLE KEY! Come on - let's give it back." | No walk to the Policeman after CONTINUE, but FAVOURS (O) says TO HAND OVER: THE BOLTHOLE KEY, for the Policeman, KEEPERS' ROW, and he waits at the cloud's edge thinking of it (6 Dec 2026) | HELD |
| Reload as the cloud lifts off THE BOLTHOLE after the hand-over | The key handed over and the BALL CUSHION home; the house opens when walked to, and mission 3 is in hand on FAVOURS and at the rim. Oak's walk to the door, where he says what he wants and its ribbon comes down, is skipped (6 Dec 2026) | HELD, at the price of Oak's scene |
| Joy's question, partner home fainted | Outside the Arena, no walk to Joy, the rim offering JUMP IN with the Pidgey alone (3 Dec 2026) | TOLL |
| Standing still in TANGLEWOOD, nobody near | AGATHA turned from her round and walked straight to the player, caught them 12 s later; the grass hid nobody for a minute (3 Dec 2026) | TOLL; fixed - only a record a fight wrote as it ended settles a fight |
| "Gotcha! WEEDLE was caught!" on a guard | The Weedle in the team and the same Weedle back on HIVE ROW, to be fought and caught again (3 Dec 2026) | TOLL and an exploit; fixed - the guard is marked before the catch is written |
| "What? CHARMANDER is evolving!" | "The fight was already won.", and a Charmander until 17 (3 Dec 2026) | TOLL; fixed - the won fight's record keeps the evolutions it owes |
| The first PIDGEY caught, on "Give a nickname to PIDGEY?" | Back on the map with the catch, never asked again, and not a word of JOY, her MEDICINE BAG or mission 1's ribbon: the compass at a bag nobody had asked for (22 Dec 2026) | STORY LOST; fixed - the question is asked again and Oak goes on from the line cut off (`docs/screens/cut-off-line/`) |
| The partner chosen, as BLUE walks up the carpet | At the rail with BLUE and the third ball gone; in the raid a stranger ran up (22 Dec 2026) | STORY LOST; fixed - he walks up again (`base/rivalGoesFirst.ts`) |
| "Got away safely!" at 4 HP, pack never opened | Back on the map with no Potion line (3 Dec 2026) | HINT LOST; fixed - said after "Back where you left off" while owed |

**The pattern behind both 3 Dec finds: a thing done "on the way back" is skipped by a reload.** A raid taken up comes back into the world by its own branch (`data.resumed` in `WorldScene.sayOnArrival`), not the way back from a fight, and the base comes back by CONTINUE, not the arrival from a raid. So whatever is only done on those arrivals - Oak's first-catch line, a gate a fight opened, a beaten guard's bag, the field-heal hint, Oak's walk to Joy - is skipped by a reload at the right moment. Hunt each one: reload in the last moment before its arrival, and ask whether anything the game *counts* (not only says) was done there.

**A reload counts as a fight, unless the record says one happened.** A raid taken up always names the tile it stood on, which is how the world tells a fight's way back, so the taken-up world settled a fight nobody had: the pack heard it. Now only a record a fight wrote as it ended (`writeFightOverResume`) settles one. Ask of anything new done on arrival: *is it keyed on the way back, or on a fight having happened?*

**A fight's bookkeeping done only as the battle closes is lost by a reload after it wrote itself down.** A catch, a getaway and a legend's one throw write the raid as the world they hand back to before the fade, so anything `completeReturnToWorld` does after that - a guard marked met, a trainer marked beaten - is undone by a reload in between. The next places to look are any `completeReturnToWorld` step after a `writeFightOver`.

Not tried yet: mid-jump, truly in the air (a real-speed page and a reload by hand); a trainer's mark before the line; a search bar; a keeper mid-sentence at base; the moment a favour's thing is handed over; a gate opened by a boss fight, or a guard's bag, reloaded before the world comes back.

## 5. "A one-time scene finishes"

Guards: each scene's own rule read off the save (`oakEscortDue`; `SaveManager.recordCloudLifted`, `SaveManager.ts:1810`, written as the cloud starts to go).

Tried:

| Trap | Verdict | Session |
|---|---|---|
| Reload as Oak and the player reach Joy | HELD - Joy at the cloud's edge does it herself when spoken to | 2 Dec 2026 |
| Reload as the cloud starts to lift | HELD, at a small price - the lift is written first, so the reveal is never shown again; the square is simply open on return | 2 Dec 2026 |

Not tried yet: the starter rail with BLUE; a gym's badge scene; the treasure chest; the legendary bird's crossing; the Raid Arena's doors; a first visit to each room.

## 6. "Nobody can wall you in"

Guards: the structure sweeps for figures that stand (`src/game/world/mapStructure.testkit.ts`); townsfolk walk a beat; the partner is not collision.

Tried: the pump pocket in Mill Square (HELD, above).

Not tried yet: a friend and their follower in a one-tile lane in a friend room; a harbour regular or another player in a doorway at base; a visitor in the Bolthole's stairwell; a hunter beside a ledge.

## 7. Left for later

- Two tabs (already hunted by `tools/playtest/staleTab.mjs` and `twoTabRaid.mjs`).
- Old saves (pinned in `SaveManager.test.ts`).
- A map built to trap, through MAKE A MAP.
- The device clock: the daily notice, the weekly cup, night raids "TILL 5AM".
- Going offline in the shared harbour and in a friend room.
