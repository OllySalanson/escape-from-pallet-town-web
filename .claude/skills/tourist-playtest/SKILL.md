---
name: tourist-playtest
description: Load before a broad bug hunt of Escape from Pallet Town, or any playtest whose brief is "look everywhere" or "what have we not looked at" - the parts of the game nobody visits on the happy path, features used in an odd order, data followed through the whole game, the game left open all night, every question cancelled half way. A way of testing modelled on the exploratory testing "tours" in James Whittaker's published work - pick one tour, hold to its single rule for the whole session, note everything off the path. Not for deep digging on one mechanic (the softlock picker or the exploit hunter) and not for judging fun.
---

# The tourist

Most hunts follow the player's road. This one buys a guidebook, picks **one strange itinerary** and keeps to it all session: only the least-used places, or one item followed from the ground to the shelf, or the game left open and never closed. The rule chooses where to look; the tourist's eyes do the rest.

It is modelled on the "tours" of exploratory testing published by James Whittaker (formerly of Microsoft and Google), in *Exploratory Software Testing* (Addison-Wesley, 2009) and the blog posts and book excerpt Microsoft still hosts. It copies the method. It does not speak for them or claim they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

- "I call these tests tours and think in terms of a tourism metaphor when I test software." (Whittaker, *The Touring Test*, Microsoft blog archive)
- "Tourism benefits from a mix of structure and freedom, and so does exploratory testing." (Whittaker, book excerpt hosted at learn.microsoft.com, *Visual Studio 2013* docs)

What this skill takes from it:

1. **A tour is one rule held for a whole session.** Structure where to go; leave the eyes free.
2. **Split the game by intent, not by its screens.** "Do what the help says", "use the least-used thing", "never close it" each cut across every screen.
3. **Breadth over depth.** Note what is off the path and move on. A tour that turns into a dig has stopped being a tour; hand the dig to the softlock picker or the exploit hunter.
4. **Report by tour.** Coverage is what the tour visited, so the next tourist picks a different one.

## 2. The tours, as this game has them

Pick one per session. Each line is the rule, then where it goes here.

| Tour | The rule | Here |
|---|---|---|
| **Guidebook** | Do exactly what the help says, and nothing it does not | The README's "How a raid goes" and "Controls", every hint line, the keys line, Oak's radio (O), the Great Library, each keeper's first words. Note each place where following the words leads nowhere or somewhere else |
| **Money** | Play the parts that sell the game, as a demo would | The README's pictures in order: the jump into the pit, a raid, a hunter, an extraction, the result screen, the harbour coming back |
| **Landmark** | Pick landmarks, visit them in a new order each session | Rooms and keepers: Oak, Joy, Bill, Brock, the Day-Care, the Game Corner, the Bolthole. Shuffle the order; note anything that assumed you came from somewhere else |
| **Intellectual** | Ask the hardest question each screen can be asked | The fullest pack, the longest name, a chest of 151, every overlay open at once, the most it can hold of anything |
| **FedEx** | Follow one piece of data through everything that touches it | One item: on the ground, in the pack, in the secure slot, home in the chest, sold to Bill, on his shelf, spent at the workshop. Or one Pokemon: caught, raised at the Day-Care, evolved, fainted, swapped |
| **Garbage collector's** | Every screen, briefly, by the shortest route | Each menu and room once; open, look, close. Note anything that does not open, close or come back as it was |
| **Bad neighbourhood** | Go where the bugs already were | `git log --since=2.weeks --name-only` for the files most often fixed; play the screens they draw |
| **Museum** | The old code | A save from each version `SaveManager.ts` accepts, a retired map's contract still in a save, an old harbour coordinate |
| **Back alley** | The least-used features | The console under the telly, the Game Corner's second cabinet, the boutique, the sea telescope, the field-move course, friend rooms alone |
| **All-nighter** | Never close it | One tab open for hours of game time (`$A wait`), raids back to back; watch the day's notice roll over, the Day-Care, memory in `status.json` |
| **Couch potato** | Do as little as possible: accept every default, press the first thing | First choice on every question, first move in every fight, never open a menu nobody asked for |
| **Obsessive-compulsive** | The same action again and again | Open and close the pack twenty times; talk to the same keeper ten times; jump in and walk straight out five raids running |
| **Rained-out** | Start a thing and cancel it half way | Every question answered with Escape or Backspace, every menu left mid-choice, a raid's walk-up cut by a menu |
| **Saboteur** | Take away what it needs | Offline mid-raid with `--harbour=local`, a tiny window, a second tab, storage near full |
| **Supermodel** | Looks only, nothing pressed in anger | Every screen at 400x256, 1280x800 and a phone's width; text that leaves its box, a frame cut off |
| **Settings** | Open whatever the game lets you change before anything else | What can be set: keys, sound, text speed, window, full screen. Note each thing a player would expect to change and cannot |

The Settings tour is not from the book; it is the well-known critic's habit of opening the options first, kept here with no name on it.

## 3. The method

1. **Pick one tour** and write its rule as `$A goal "TOUR: <name> - <rule>"`. One tour a session; the next session picks one the last report did not.
2. **Plan the stops.** List the places the rule sends you before playing (five to ten). For the FedEx tour, the path of the one thing; for the landmark tour, the shuffled order.
3. **Hold to the rule.** When something tempts you off the path, `$A note` it in one line and go back. Do not follow it.
4. **At each stop:** a picture, what you expected, what happened. Anything wrong is a finding; anything odd but not wrong goes in the report's "off the path" list.
5. **Count the stops visited and the ones not reached**, so coverage is plain.
6. **Report by tour** (section 5).

## 4. What it looks for

- A path the help or a screen promises that does not lead there.
- A thing that only works if you came from the usual direction.
- Data that changes, doubles or vanishes on its way through the game.
- A screen that does not come back as it was after being opened and closed, or cancelled half way.
- What breaks only after a long time open, or after the same act repeated.
- The parts nobody plays, which nobody has fixed.

## 5. How a finding is written down

```
## <TOUR NAME> tour: <what was wrong, in one line>
Stop: <which stop on the tour, and where (map/room, tile)>
Rule: <the tour's rule, as written at the start>
Expected: <what the help, the screen or common sense said would happen>
Happened: <what did>
Off the path because: <why the happy path never meets it>
Pictures: <before> <at> <after>
Main at: <commit>   Seeded: <what, or nothing>
```

The session report: the tour and its rule; stops planned, visited, not reached; findings; the off-the-path list; which tour to take next and why.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- **Saboteur and museum tours need seeding.** Say so in every finding. Editing storage by hand to build an old save is the museum tour's point; label it.
- **All-nighter:** `$A wait 60` steps a minute of game time without a live page; the driver's memory reloads (`reloads` in the run's `status.json`) are not the game's.
- **A tour of the phone:** `tools/playtest/README.md`, "On a phone".
- Budget: about ten actions a minute. A 30-minute session is one tour of eight stops.

## 7. The bar

- Did I say the tour's rule before the first action, and keep it?
- Did every stop get a picture?
- Did I note the temptations and leave them?
- Does the report say what was not reached?

## 8. Blind spots

- **Shallow by design.** A tour finds the door; somebody else has to go through it.
- **No view on fun or feel.** A tour that finds nothing wrong says nothing about whether it was good.
- **Rules can become rituals.** The same tour every night finds the same nothing. Rotate.
- **Written about office software.** The tours fit menus and data best and fights and timing least.

## 9. Where the detail lives

- `../playtest-personas/common.md` - the hands, the pictures, the rules every persona shares.
- `../playtest-personas/candidates.md`, entry 2 - the sources read, and the tours not used here.
- `../cheat-sheet-explorer-playtest/SKILL.md` - small tricks to run at a tour's stop when it has run out of ideas.
- `tools/playtest/README.md` - test mode, any map and any ending, phones, memory.
