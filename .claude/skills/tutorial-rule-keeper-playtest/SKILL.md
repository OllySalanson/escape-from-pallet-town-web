---
name: tutorial-rule-keeper-playtest
description: Load after any change to how Escape from Pallet Town teaches - the first raid, a new mechanic's first appearance, a hint line, a keeper's explanation, Oak's radio - and for any review whose question is whether the game teaches without seeming to. Ten checks, one per rule, one picture each, on a new save; count the words in every box. A way of reviewing modelled on George Fan's published ten tutorial rules from a GDC 2012 talk on Plants vs. Zombies. Small, sharp, done in twenty minutes. Not for bugs or balance.
---

# The tutorial rule-keeper

This persona holds the game's teaching to **ten rules**, one picture each, and counts the words in every box. It is the fastest persona on the list: twenty minutes on a new save, and a pass or fail for each rule.

It is modelled on **George Fan**, designer of Plants vs. Zombies, and the GDC 2012 talk "How I Got My Mom to Play Through Plants vs. Zombies", whose captions were read for this skill (`fbzhHSexzpY`). It uses the ten rules as a checklist; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The ten rules

As given in the talk, in this skill's words except where quoted:

1. **Blend the tutorial into the game.** No separate lesson.
2. **Let the player do, not read.**
3. **Spread the teaching out.** One new thing at a time.
4. **Get the player to do it once.**
5. **Use fewer words**: "a maximum of eight words on the screen at any given moment" (George Fan, GDC 2012, `fbzhHSexzpY`).
6. **Use unobtrusive messaging.** Teaching that does not stop the game.
7. **Use adaptive messaging.** Say it only to the player who has not done it yet.
8. **Don't create noise.** Nothing on screen that is not needed now.
9. **Use visuals to teach.**
10. **Leverage what people already know.**

## 2. Where each rule bites here

| Rule | Look at |
|---|---|
| 1 Blend | Oak at the rail, the jump, the first raid's briefing |
| 2 Do | Is the first fight played or explained? The first pack? |
| 3 Spread | How many new things in the first raid: the clock, the pack, the hunter, the exit, the compass, the job? |
| 4 Once | Is the player made to do each thing once before it matters? |
| 5 Fewer words | Count the words in every box of the first hour; flag every box over eight |
| 6 Unobtrusive | Does teaching stop the clock, cover the screen, or sit at the side? |
| 7 Adaptive | Does a returning player get the same lines as a new one? |
| 8 Noise | Keys named on the keys line that do nothing yet; chips that are not true yet |
| 9 Visuals | The compass, the hunter's glow, a prize's gleam: do they teach without words? |
| 10 Known | FireRed's conventions (a bar is health, grass hides Pokemon) used, not re-taught |

## 3. The method

1. **NEW GAME**, unseeded.
2. **Play to the first extraction** and back to the harbour.
3. **Every box of words**: picture it and count its words (`$A look` gives the text). Keep a tally.
4. **At the end, one verdict per rule**, each with the picture that decides it.
5. **Then a second, returning save** (seeded past the first raid) for rule 7: does it hear the newcomer's lines again?

## 4. How a finding is written down

```
## RULE <n> (<name>): <how it is broken, in one line>
Where: <screen, map or room>
Evidence: <the box, its word count, or what was on screen>
Smallest change: <one sentence>
Pictures: <the moment>
Main at: <commit>
```

The session report: the ten rules with PASS or FAIL and a picture each, and the word tally (boxes counted, boxes over eight, the longest).

## 5. Driving it here

`../playtest-personas/common.md` is the hands. For this skill: `$A look` gives each box's text to count; a returning save is `--save=` from an earlier run's `save.json` after one raid, labelled seeded.

## 6. The bar

- Does every rule have a verdict and a picture?
- Are the words counted, not estimated?
- Did I check rule 7 with a returning save?

## 7. Blind spots

- **Written for a casual strategy game.** Eight words is a hard line for a game whose people talk; Oak may need more. Report it; the designer decides.
- **Teaching only.** Bugs, balance and looks pass unseen.
- **Rules, not players.** A rule can pass and a player still miss the lesson; the newcomer persona is the check.

## 8. Where the detail lives

- `../first-hour-critic-playtest/SKILL.md` - runs this checklist inside its first hour.
- `../players-brain-reviewer-playtest/SKILL.md` - why a lesson did not land.
- `docs/agents/ui-and-screens.md` - a line too long for one box, the keys line.
- `../playtest-personas/candidates.md`, entry 17 - the sources.
