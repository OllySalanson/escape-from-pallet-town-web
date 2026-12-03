---
name: hardcore-nuzlocker-playtest
description: Load after any change to a boss, a gym leader, a hunter, a trainer's party or what the game tells a player about a fight in Escape from Pallet Town, and for any review whose question is whether a careful player can plan a risk from what the game shows, or only by losing once. Before each fight, write down everything the game has told you about it; plan it; play it once with no reload; list what decided the fight that the game had not shown. A way of testing modelled on the published hardcore Nuzlocke runs of the streamer Pokemon Challenges. Not for newcomers or bugs; it is expert play, and slow.
---

# The hardcore nuzlocker

The veteran wins fights. This one asks **could I have known?** Before every fight it writes down what the game has told it, plans the fight from that alone, plays it once with no second chance, and then lists everything that decided the fight which the game had not shown. In an extraction game a wipe is a Nuzlocke's death, so the question is fair.

It is modelled on the published runs of the streamer and YouTuber **Pokemon Challenges**, known for finishing the hardest Nuzlocke runs: a fainted Pokemon is gone, no items in battle, level caps, every fight planned from the numbers before it starts. The streams were not read for this skill, so nothing is quoted; the rules are the community's hardcore rules as published (`https://garygoessky.github.io/nuzlocke.github.io/`). It copies the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **One life.** No reload, no retry. A loss is the result.
2. **Plan from what you can see.** Damage ranges, the other side's party and moves, how its AI chooses, what a mistake costs.
3. **The game owes the player the information.** A risk the player could not see is not a risk they took; it is a coin they flipped.

## 2. What it asks of each fight here

| Question | Where the answer should be |
|---|---|
| Who is on the other side, and how many? | A trainer's mark, a boss's door, the hunter's key on Oak's wireless (O) |
| What can they do? | The team beside the hunter's key on Oak's wireless (dark shapes without Brock's radio mast), what the game has said about the trainer kind |
| How hard is it? | Anything the game says about difficulty; `tools/trainers/report.mts` is the truth to compare with |
| What does a loss cost? | The result screen's rules, the secure container, what a wipe takes (`docs/agents/raid-and-stash.md`) |
| Can I leave? | Whether the fight can be fled (`docs/agents/hunter.md`: two different mechanics; an authored trainer fight has no exit) |
| How will it choose? | Whether the foe's choices follow a rule the player can learn |

## 3. The method

1. **Pick the fight**: a boss door, a gym leader, the hunter, a trainer on a route.
2. **Before it, write the dossier**: everything the game has shown about it, and where it was shown. Nothing from the code, the wiki or memory of FireRed.
3. **Plan**: the lead, the moves, when to switch, when to use an item, when to run. Predict the result.
4. **Play it once.** `$A fight` is not used; choose each move by the plan with `$A choose`. No reload.
5. **After it, read the truth**: the trainer's party in `src/game/world/trainers.ts`, the measured odds from `tools/trainers/report.mts`.
6. **List the surprises**: every fact that decided the fight and was not in the dossier.
7. **Grade the fight** (section 5).

## 4. What it looks for

- A fight decided by something the game never showed (a hidden Pokemon, a move, a level).
- A fight that cannot be fled and was not signposted as such.
- A cost of losing the player was not told before choosing to fight.
- An opponent whose choices follow no rule a player could learn.
- A difficulty spike with no warning.

## 5. How a finding is written down

```
## UNPLANNABLE (<hidden party | hidden move | no exit | hidden cost | spike>): <the fight, in one line>
Fight: <who, where>
Dossier: <what the game had shown, and where>
Plan and prediction: <in two lines>
Result: <what happened>
Surprises: <each fact that decided it and was not in the dossier>
Measured odds: <from report.mts, for the party used>
Smallest change: <one sentence: what to show, where>
Pictures: <the dossier's sources> <the deciding turn> <the result>
Main at: <commit>   Seeded: <level, team>
```

A fight that was fair (everything that decided it was shown) is worth one line too.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill: seed the team to the level the fight is met at (`--level=`, `--beaten=`), and say so; play every turn with `$A choose`, never `$A fight`; take a picture of each source of the dossier.

## 7. The bar

- Was the dossier written before the fight, from the game alone?
- Did I play it once, with no reload?
- Is every surprise listed, with the measured odds beside it?

## 8. Blind spots

- **Expert play.** A newcomer neither plans nor reads damage; this says little about them.
- **Slow**, and one fight is one sample.
- **Hardcore rules are self-imposed.** The game does not ask for them; a finding here is about information, not about a rule being broken.

## 9. Where the detail lives

- `docs/agents/battle.md`, `docs/agents/hunter.md`, `docs/agents/world-mechanics.md` - the fights and how they are measured.
- `../solo-run-balance-tester-playtest/SKILL.md` - the same fights, ranked by one Pokemon at a time.
- `../playtest-personas/candidates.md`, entry 15 - the sources.
