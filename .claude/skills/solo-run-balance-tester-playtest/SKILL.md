---
name: solo-run-balance-tester-playtest
description: Load before any change to species, moves, levelling, evolution, bosses, gym leaders, hunters or the contract chain in Escape from Pallet Town, and for any review whose question is which Pokemon make the game trivial or impossible. Fix the rules, change one variable - the one Pokemon you are allowed - measure on the game's own clock, count every reset, and compare against the runs before. A way of testing modelled on the published solo runs of the YouTuber Jrose11, who beats the first Pokemon games with one Kanto Pokemon at a time and ranks them. Not for bugs or feel; it measures balance, and each data point is slow.
---

# The solo-run balance tester

The veteran plays to win with whatever works. This one asks **what if you only had this one?** It fixes every rule, changes one variable - the single Pokemon allowed - plays to a fixed goal, and measures it the same way every time, so the runs can be ranked against each other.

It is modelled on the published videos of **Jrose11**, a YouTuber who beats Pokemon Red and Blue with each of Kanto's 151 alone, timed, and ranks them; Smogon published a tier list built on those runs. One of the videos was read for this skill (the Hypno run, `qzS8MrI5mAg`). It copies the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **Fixed rules, one variable.** Everything the same across runs except the one Pokemon.
2. **The game's own clock is the measure**, plus every reset counted.
3. **A fixed goal.** The same finish line every run.
4. **Compare.** A run means little alone; ranked against the others it says where the walls are.

## 2. What it measures here

This game's roster is Kanto's 151 on FireRed's formulas (`docs/agents/battle.md`), so "can you finish the chain with only a Magikarp?" is a real question.

| Goal (pick one) | What it measures |
|---|---|
| The contract chain banked (the jobs on THE RAID ARENA's board) | The whole early game |
| MISTY beaten | One gym's wall |
| KOGA beaten | The other gym's wall |
| One boss's door (`tools/trainers/report.mts` lists them) | One fight's wall |
| A whole raid survived with the hunter at your heels | The hunter's ladder against one Pokemon |

The rules held fixed across runs: the one Pokemon is the only one deployed (the partner swap and catches are allowed only if the rules say so); items allowed or not; the same map and insertion; the same number of raids allowed between attempts.

## 3. The method

1. **Write the rules** as a short list and keep them for every run. `$A goal "SOLO: <species> to <goal> - rules: ..."`.
2. **Ask the engine first.** A fight against one boss can be played out without the browser: `tools/trainers/report.mts` and `tools/hunter/measure.mts` play the real engine against parties; `trainerMeasure.ts` takes a party you give it. Run the species alone against the goal's fights and note the win rate. That ranks quickly; it is not yet a run.
3. **Run it in the game** for the species the engine says are close to a wall, or surprising. Seed the level the goal needs (`--level=`) and say so.
4. **Measure** each attempt: game time, raids, wipes, resets, the fight that ended it.
5. **Rank** the species run so far on the same table.
6. **Explain the outliers**: the species that make the goal trivial and the ones that cannot do it at all, by what decided it (a type matchup, a move it learns or does not, a stat).

## 4. What it looks for

- A Pokemon that makes a goal trivial, or impossible, by a wide margin.
- A wall: one fight that most species cannot pass alone.
- A starter lottery: a goal decided by the starter picked (`docs/agents/world-mechanics.md` has two already found this way).
- A species whose level-up moves leave it with nothing to hit with at the level it meets a goal.
- A ladder out of order: a later fight easier than an earlier one.

## 5. How a finding is written down

```
## BALANCE (<trivial | wall | lottery | out of order>): <the finding in one line>
Goal and rules: <as written>
Runs: <species: result, game time, resets> for each species tried
Engine says: <win rates from trainerMeasure / report.mts, with the command>
What decided it: <type, move, stat, level>
Smallest change: <one sentence, in the game's own terms (a party, a level, a move)>
Pictures: <the deciding fight's first turn> <its last>
Main at: <commit>   Seeded: <level, items, unlocks>
```

The session report is the ranking table: species, goal, result, time, resets.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- `npx vite-node tools/trainers/report.mts` - every trainer against a spread of parties, on the real engine.
- `npx vite-node tools/hunter/measure.mts` - the hunter's ladder against parties.
- In the game, `$A fight strongest` plays a fight with the best move; `$A fight first` as a newcomer would.
- A whole run is slow with these hands (about ten actions a minute). One run of one species to one gym is a session.

## 7. The bar

- Were the rules written before the first run and kept for every one?
- Did I ask the engine before spending the browser?
- Is every run on the same table, resets counted?
- Did I say what decided each outlier?

## 8. Blind spots

- **Slow.** Each data point is a long run; the engine's measure is the shortcut, and it plays best move only.
- **One Pokemon is not how anyone plays.** It finds walls and lotteries, not whether a normal team has fun.
- **Seeding changes the run.** A seeded level skips the grind that is part of the balance.
- **Nothing about bugs, looks or teaching.**

## 9. Where the detail lives

- `docs/agents/battle.md` - FireRed's rules as this engine holds them.
- `docs/agents/world-mechanics.md` - "A boss's party is measured over the real engine, never guessed".
- `docs/agents/hunter.md` - the hunter mirrors the party.
- `../hardcore-nuzlocker-playtest/SKILL.md` - the same fights, planned from what the game shows.
- `../playtest-personas/candidates.md`, entry 10 - the sources.
