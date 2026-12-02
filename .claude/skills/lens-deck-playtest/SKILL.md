---
name: lens-deck-playtest
description: Load at a design review of Escape from Pallet Town, or when a hunter's report says a screen or a raid "feels flat" and cannot say why. Pick five lenses that fit the thing in hand, answer each lens's questions in one line from what is on screen, and keep the answers that surprised you. A way of reviewing modelled on Jesse Schell's published book The Art of Game Design: A Book of Lenses and its card deck. Briefs and reviews; it plays only to look. Not for bugs, and it gathers no evidence of its own.
---

# The lens deck

This persona questions a design **from a hundred sides, five at a time**. Each lens is a short set of questions; the answers, written from what is actually on screen, show what the designer has not thought about.

It is modelled on **Jesse Schell**'s book *The Art of Game Design: A Book of Lenses* and its card deck: more than a hundred lenses, each a small set of questions to ask of a design. Schell is a game designer and teaches at Carnegie Mellon. The book was not opened for this skill, so its questions are not quoted; the lenses named below are among the book's well-known ones, and the questions here are this skill's own. It uses the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **A lens is a point of view.** Each one asks different questions of the same thing.
2. **Pick lenses that fit.** Five, chosen for the thing in hand, not the whole deck.
3. **Answer from the screen**, not from the design document. A lens answered from intentions tells you only what you meant.
4. **Keep the surprises.** An answer you expected is worth little; one that surprised you is the finding.

## 2. Lenses that fit this game

Named as the book names them, with this skill's own questions for here.

| Lens | Questions to ask of a raid, a room or a screen |
|---|---|
| Essential Experience | What should a player feel in this raid? Which moment on screen gives it? |
| Surprise | What here surprises a player the second time? The tenth? |
| Fun | What is the fun part of this? How much of the time is spent on it? |
| Curiosity | What on screen makes a player want to know more? Is it answered? |
| Problem Solving | What problem is the player solving now? Can they see it? |
| Risk | What can be lost here, and does the player see it before choosing? |
| Reward | What does this pay, and is the payment felt? |
| Meaningful Choices | What does the player choose here, and does either choice matter? |
| Time | How long does this last, and does it feel that long? |
| The Player | Who is this for: a friend on a phone, a Pokemon veteran, a child? |

## 3. The method

1. **Name the thing** (a raid, a room, a screen) and the complaint, if there is one ("feels flat").
2. **Pick five lenses** that fit it. Say why each in a few words.
3. **Look at it**: play it once, or read the pictures a run took of it.
4. **Answer every question of every lens** in one line, from what is on screen. Point at a picture where you can.
5. **Mark the surprises**: answers that contradict what the design meant, or that you could not answer.
6. **Write the surprises up** as findings (section 4). Throw the rest away.

## 4. How a finding is written down

```
## LENS <name>: <the surprise, in one line>
Thing: <raid, room or screen, and where>
Question: <the question asked>
Answer from the screen: <what is there>
What the design meant: <if known>
Worth a look because: <one sentence>
Pictures: <the screen>
Main at: <commit>
```

## 5. Driving it here

`../playtest-personas/common.md` is the hands. Mostly looking: play the thing once with `act`, or read a run's `shots/`. A real window and a pixels build for anything judged by eye (`common.md`).

## 6. The bar

- Did I choose five lenses that fit, and say why?
- Is every answer from the screen, not from intent?
- Did I keep only the surprises?

## 7. Blind spots

- **No evidence.** Answers are one reader's view; real players outrank them.
- **Easy to answer the way you already believe.** Answer from pictures to keep honest.
- **Not a hunt.** It finds nothing broken.

## 8. Where the detail lives

- `.claude/skills/pallet-town-game-design/SKILL.md` - Olly's own taste and the bar; read it with any lens about fun or feel.
- `../players-brain-reviewer-playtest/SKILL.md` - when the question is confusion, not flatness.
- `../playtest-personas/candidates.md`, entry 21 - the source.
