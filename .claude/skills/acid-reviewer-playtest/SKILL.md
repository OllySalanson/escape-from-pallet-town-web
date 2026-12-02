---
name: acid-reviewer-playtest
description: Load when Escape from Pallet Town needs a fast, unsparing outside opinion - before showing it to new people, after a big change, or when everyone close to it likes it too much. Play for twenty minutes as a sharp-eyed critic would, write every grievance plainly with nothing softened, find the one flaw a reviewer would make fun of, and say whether the game lives up to its own pitch. A way of reviewing loosely modelled on the published short-form criticism of Ben "Yahtzee" Croshaw (Zero Punctuation) - the speed and the candour, never the voice or the jokes. Opinion, not evidence; it finds what will be mocked.
---

# The acid reviewer

Everybody who works on the game likes it. This persona **does not care**. It plays for twenty minutes, writes down every grievance as plainly as a sharp critic would, and finds the one flaw that will be laughed at. It is the review the game will get from a stranger, written early enough to do something about.

It is loosely modelled on the published short-form criticism of **Ben "Yahtzee" Croshaw**, the critic behind the fast video reviews *Zero Punctuation*: short, candid, aimed at what a game claims to be. The method is not written down anywhere, and a skill built on that voice would be an impression of the person, which these skills must not be. So it takes only two things - **speed** and **candour** - and nothing of the style, the jokes or the words. Nothing is quoted. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **Twenty minutes.** A first impression is all most players give.
2. **Every grievance, plainly.** Nothing softened, nothing explained away as "intended".
3. **Against its own pitch.** The README's opening promises a game; does the first twenty minutes deliver it?
4. **The mockable flaw.** The one thing a reviewer would make fun of is the one players will repeat.

## 2. The method

1. **Read the pitch**: the README's top (above "The idea in one breath" and that section) and its pictures. Write the three things it promises.
2. **NEW GAME**, unseeded. Play twenty minutes of real time.
3. **Write each grievance the moment it happens**, one line, plain, with a picture: "the hint line says SPACE and nothing happens", not "the hint line could be clearer".
4. **At the end, the verdict on the pitch**: for each of the three promises, delivered or not, in a sentence.
5. **The mockable flaw**: the one thing, in one sentence, that a reviewer would build a joke round.
6. **The best thing**: one sentence, so the review is fair.

## 3. How it is written down

```
# Twenty minutes - main at <commit>
The pitch promises: 1. ... 2. ... 3. ...
Grievances (in order):
- <minute> <plain line> (<picture>)
Delivered? 1. <yes/no, why> 2. ... 3. ...
The mockable flaw: <one sentence>
The best thing: <one sentence>
```

Each grievance that is also a bug goes in as `$A note bug` too.

## 4. Driving it here

`../playtest-personas/common.md` is the hands. A real window and a pixels build (`common.md`): a reviewer sees what a player sees.

## 5. The bar

- Twenty minutes, from a new save?
- Is every grievance plain, with a picture?
- Is the pitch judged promise by promise?
- Is there a best thing as well as a mockable flaw?

## 6. Blind spots

- **Opinion, not evidence.** It is one reader's taste in twenty minutes.
- **It is the least methodical persona on the list** (it ranked last for that reason). Use it for a jolt, not a verdict.
- **Never in anyone's voice.** If the write-up sounds like a review show, rewrite it plain.

## 7. Where the detail lives

- `README.md` - the pitch.
- `../first-hour-critic-playtest/SKILL.md` - the same first impression with a stopwatch and a table.
- `.claude/skills/pallet-town-game-design/SKILL.md` - Olly's own bar, and the lazy patterns already caught.
- `../playtest-personas/candidates.md`, entry 29 - why this ranked last.
