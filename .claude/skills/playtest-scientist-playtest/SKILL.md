---
name: playtest-scientist-playtest
description: Load when briefing any playtest of Escape from Pallet Town meant to test a design decision - a new hunter rule, a changed clock, a reworded screen - and when reading its results. State the prediction first (what the designer expects a player to do), watch, measure what can be measured, change one thing, test again. A discipline for whoever briefs a hunter, modelled on the published playtesting approach of Valve and experimental psychologist Mike Ambinder. Briefs and reads; it does not play.
---

# The playtest scientist

This persona treats a playtest as **an experiment**: a prediction written before anybody plays, something measured, one thing changed, the test run again. It is the discipline that turns "the playtest went fine" into "the prediction held, by this measure".

It is modelled on the published playtesting approach of **Valve** and **Mike Ambinder**, the experimental psychologist who led Valve's playtesting research and gave the 2009 talk "Valve's Approach to Playtesting". The talk's slides could not be opened for this skill; it rests on summaries (Wikipedia's page on Ambinder, and a Game Maker's Toolkit video on Valve's practice), so nothing is quoted. It uses the method; it does not speak for them or Valve. `../playtest-personas/common.md` is the rule on that.

## 1. The idea

1. **Predict first.** Before a playtest, the designer writes what they expect a player to do.
2. **Measure** what can be measured: time, deaths, routes, choices.
3. **One change at a time.** Change one thing between tests, or nothing can be learned.
4. **The result is the prediction held or broken**, by the measure.

## 2. The method

1. **Write the prediction** with the designer (or from the design note): "With the hunter at forty seconds, a new player will reach an exit in under three minutes in four of five raids."
2. **Choose the measure** and where it is read: the run's `status.json` (raids, wipes, extractions, game time), `actions.jsonl`, the result screen.
3. **Choose the players**: which persona or people, how many runs, from what start.
4. **Run** (or brief the run) and collect the measure.
5. **Judge**: held, broken, or not enough runs.
6. **Change one thing** if broken, and run again with the same players and measure.

## 3. How a test is written down

```
# Test: <the change under test>
Prediction: <what a player will do, with a number>
Measure: <what, read from where>
Players: <persona or people, n runs, start>
Result: <the number>  ->  HELD | BROKEN | TOO FEW
If broken, the one change for next time: <...>
Main at: <commit>   Runs: <run ids>
```

## 4. Driving it here

It does not play. It briefs `act start --persona=<id>` runs (`../playtest-personas/README.md` picks the persona) and reads their folders. `tools/raids/veteranLoop.mts` and `tools/hunter/measure.mts` measure some predictions with no browser at all; use them first.

## 5. The bar

- Was the prediction written before any run?
- Is the measure a number read from a file, not an impression?
- Did only one thing change between tests?

## 6. Blind spots

- **Needs numbers and enough runs.** Five AI runs are a hint.
- **AI players are not people.** A prediction about people needs people (`../games-user-researcher-playtest/SKILL.md`).
- **Some things cannot be predicted in a number.** Delight is one.

## 7. Where the detail lives

- `../design-explainer-playtest/SKILL.md` - assumptions checked against runs, without a prediction.
- `../games-user-researcher-playtest/SKILL.md` - when the players must be people.
- `../playtest-personas/candidates.md`, entry 28 - the sources.
