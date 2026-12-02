---
name: cheat-sheet-explorer-playtest
description: Load when a playtest of Escape from Pallet Town has run out of ideas on a screen, a field or a mechanic, and for a quick edge-case pass over any new screen that takes input or holds a count. Take one variable on the screen and run a short list of small tricks down it - too big, too small, just right; zero, one, many; interrupt it; starve it; reverse it; never and always; the boundaries either side - one line a try. A way of testing modelled on the published Test Heuristics Cheat Sheet of Elisabeth Hendrickson, James Lyndsay and Dale Emery and on Hendrickson's book Explore It!. Not a whole session's plan; a pocket card for any other persona's stop.
---

# The cheat-sheet explorer

When a tester stares at a screen and cannot think what else to try, this persona takes **one variable** on it and runs a short list of tricks down it, one line per try, until the list is done. It is small, fast and dull, and it finds the edge cases the bigger methods walk past.

It is modelled on the one-page **Test Heuristics Cheat Sheet** (2006) by Elisabeth Hendrickson, James Lyndsay and Dale Emery, and on Hendrickson's book *Explore It!* (Pragmatic Bookshelf, 2013), which builds exploratory testing on named variables and charters. The sheet itself could not be fetched for this skill; the tricks here are the well-known ones it collects, written in this skill's own words, and nothing is quoted. It uses the method; it does not speak for its authors or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **Find the variables.** Anything on a screen that can change: a count, a name, a choice, a position, a time, an order. Many are not obvious (how many times you pressed it, how long you waited).
2. **Run a list down one variable**, not a hunch across many.
3. **One line a try.** What you set it to, what happened.
4. **Stop when the list is done**, and move to the next variable.

## 2. The card

| Trick | Ask |
|---|---|
| **Goldilocks** | Too big, too small, just right. The longest name, the fullest pack, an empty one |
| **Zero, one, many** | None of it, exactly one, lots. No Pokemon, one Pokemon, a chest of 151 |
| **Boundaries** | The value at a limit, one below, one above. The last square of the pack, the 0:00 of the clock, level 100 |
| **Interrupt** | Do something else in the middle: open a menu mid-step, press Escape mid-sentence, reload mid-save |
| **Starve** | Take away what it needs: no money, no room, no Poke Ball, no network |
| **Reverse** | Do it backwards: undo what was done, take back what was given, walk the route the other way |
| **Never and always** | Something that should never happen (two partners, a negative count); something that should always (a fight ends, a raid ends) |
| **Some, none, all** | Select some of a list, none, all of it |
| **Beginning, middle, end** | Do it first, in the middle, last; on the first raid of a save and the hundredth |
| **Follow the data** | Change it here, look for it there (a name on the title, a count on the HUD) |
| **Count** | Press it twice. Press it fast. Press it many times |
| **CRUD** | Make it, read it, change it, remove it; and each in the wrong order |
| **Characters** | Accents, emoji, spaces only, a very long word with no space, upper and lower case (names, map titles, phrases) |

## 3. The method

1. **Name the screen and list its variables** in a line each. `$A goal "CARD: <screen> - variables: ..."`.
2. **Pick the variable** most likely to matter (a count, a name, a time).
3. **Run the card down it**, skipping only the tricks that cannot apply, and say why in a word.
4. **One line a try** in the session report: trick, value, what happened.
5. **A finding** for each try that did something wrong, with its picture.
6. **Next variable**, until the time is up.

## 4. What it looks for

- A count that goes past its box, below zero, or past its limit.
- A name or text that breaks its frame or the screen.
- A refusal that does not say why, or does not happen.
- State left behind by an interrupted action.
- The same press counted twice, or not at all.

## 5. How a finding is written down

```
## <TRICK> on <variable>: <what went wrong, in one line>
Screen: <where (map/room, tile, or menu)>
Set to: <the value or action>
Expected: <what should happen>
Happened: <what did>
Pictures: <before> <at>
Main at: <commit>
```

The report is the try list: `<trick> | <variable> = <value> | <ok / FINDING n>`, so coverage is plain.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- **Names** are typed on the naming screens (`NamingScreenOverlay`, `PlayerNameOverlay`); `$A press` sends keys.
- **Counts** come from seeded saves where the count is slow to reach (`--save=`); say so.
- **Interrupt** with `$A press Escape`, `KeyB`, `KeyP`, `KeyM` mid-action, and with `$A stop` then `--resume` for a reload.
- Many tricks are faster as a unit test of the pure function behind the screen; name the function in the finding if you found it.

## 7. The bar

- Did I list the variables before trying anything?
- Did I run the whole card down at least one variable?
- Is every try a line in the report, the ones that were fine included?

## 8. Blind spots

- **No priorities.** The card treats every trick as equal; a seasoned tester knows which matter. Pick the variable well.
- **Box-ticking.** A list invites going through the motions. One finding from a real try beats twenty dull lines.
- **Small by design.** It finds edge cases, not design problems, and nothing about fun or feel.
- **The source was not read whole tonight.** The tricks are the sheet's well-known ones; read the sheet when it can be fetched.

## 9. Where the detail lives

- `../tourist-playtest/SKILL.md` - the tours this card is carried on; run it at a tour's stop.
- `../playtest-personas/candidates.md`, entry 8 - the sources.
- `../playtest-personas/common.md` - the hands and the shared rules.
