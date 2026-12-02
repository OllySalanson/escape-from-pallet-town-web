---
name: fix-it-tomorrow-loop-playtest
description: Load when running a series of playtests of Escape from Pallet Town over several sessions or nights, and when deciding what to do with a hunter's findings before the next hunter goes in. After each report, fix the findings with an obvious cause at once, send the next hunter in on the fixed build with the old finding as a check, and keep going until a round finds nothing new on the question. A way of running a fleet modelled on RITE, Rapid Iterative Testing and Evaluation, published by Microsoft's games user research group (Medlock, Wixon, Terrano, Romero and Fulton, 2002). Not a persona that plays; a rhythm for the ones that do.
---

# The fix-it-tomorrow loop

This is not a way of looking but **a rhythm for the fleet**: find, fix the obvious, send the next tester in on the fixed build, and let them prove the fix while they look for the next thing. It stops a night of hunters all reporting the same broken screen.

It is modelled on **RITE** (Rapid Iterative Testing and Evaluation), published in 2002 by Michael Medlock, Dennis Wixon, Mark Terrano, Ramon Romero and Bill Fulton of Microsoft's games user research group: when a tester hits a clear problem, fix it before the next tester sits down. It was read for this skill only in summary (`https://en.wikipedia.org/wiki/RITE_method`), so nothing is quoted. It uses the method; it does not speak for its authors. `../playtest-personas/common.md` is the rule on that.

## 1. The idea

1. **Fix between testers**, not after all of them.
2. **Only the obvious.** A finding with a plain cause and a small fix goes in now; a design question waits.
3. **The next tester is the check.** They meet the fixed screen as a stranger; if they trip again, the fix did not work.
4. **Stop when a round finds nothing new** on the question.

## 2. The rhythm here

```
 HUNT (a persona, one session)
   -> TRIAGE its findings: obvious cause + small fix?  -> FIX NOW (a small PR)
                                                       -> WAIT (design question: to the captain)
   -> NEXT HUNT on the fixed build, with the old findings as checks
   -> repeat until a round finds nothing new on the question
```

## 3. The method

1. **One question** for the series ("can a new player get through the first raid?").
2. **Hunt**: one persona, one session, on the current `main`.
3. **Triage** each finding: obvious cause and a fix under an hour goes to FIX NOW; anything else is WAIT, with a line on why.
4. **Fix** the FIX NOW findings, each as its own small pull request through the usual checks; wait for them to merge.
5. **Brief the next hunt** on the new `main`: the same question, a persona (the same or another), and the fixed findings listed as checks to confirm.
6. **Record the round** (section 4).
7. **Stop** when a round finds nothing new, or after the number of rounds the captain set.

## 4. How a round is written down

```
# Round <n> - main at <commit> - <persona>
Question: <the series' question>
Checks from last round: <finding: FIXED HOLDS | FIXED FAILS | NOT REACHED>
New findings: <n>
  FIX NOW: <finding> -> <PR url>
  WAIT: <finding> - <why>
Next round: <persona, start>
```

## 5. Driving it here

`../playtest-personas/common.md` is the hands. Each round's hunt is a persona's run (`act start --persona=<id>`); the fixes are ordinary pull requests, each with its own checks (AGENTS.md: the pull request's checks are the gate). Fetch `main` before each round (a long series sees `main` move under it).

## 6. The bar

- Is every round on a newer build than the last, with its commit named?
- Did every FIX NOW get checked by the next round?
- Is every WAIT finding sent to whoever decides it?

## 7. Blind spots

- **Fixes can hide the next problem's cause.** A quick fix to a symptom passes the check and leaves the cause.
- **Not for design questions.** Only obvious fixes go in between rounds.
- **It needs fixers on hand.** Without them it is just a series of hunts.

## 8. Where the detail lives

- `../session-tester-playtest/SKILL.md` - charters and debriefs for each round's hunt.
- `../directors-checklist-playtest/SKILL.md` - ranking the triage.
- `../playtest-personas/candidates.md`, entry 25 - the source.
