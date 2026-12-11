# A lost raid is one card

The launch morning's MISSING 2 (11 Dec 2026): a newcomer lost her first raid
five minutes in. Between the last battle line and the way home she met three
beats of line-up, each held for a key, then a page of fourteen sentences. The
best line on it was buried in the middle: "What beat you? BUBBLE hit you twice.
You never used your 3 Potions." The captain: "Yeah, we don't want any walls of
text."

**The feeling.** When the raid is lost, the player sees in one glance what
beat them and where everything went: home, gone, or waiting where they fell.
They feel stung, not lectured, and tell a friend "an Eevee got me, but my
medicine bag is still lying out there - I'm going back for it."

## Before and after

All of these are from a brand new save's first raid. Joy's medicine bag was
picked up, the team was on 1 HP, and the raid was lost to whatever found it
first. They were played by `tools/playtest/lossCard.mjs` against test-mode
builds: main at 2afedc56b (before), and this branch (after).

| | Screens | Presses to the way home | Words |
|---|---|---|---|
| Before, 1280x720 | 4 | 3 | 319 |
| Before, phone held upright | 4 | 3 | 354 |
| After, 1280x720, real speed | 1 | 0 | 64 |
| After, phone held upright, real speed | 1 | 0 | 64 |

The words are everything on the result screen, counted the same way both
times. That includes the frame's title, the keys line and the next job's card.

**Before** at 1280x720: the fall ([before-1](before-1.png)), what was taken
([before-2](before-2.png)) and what was held ([before-3](before-3.png)). Each
beat waits for a key. Then comes the report of fourteen sentences
([before-4](before-4.png)). The same four on a phone are
`before-phone-1.png` to `before-phone-4.png`.

**After**: one card ([after.png](after.png), and on a phone,
[after-phone.png](after-phone.png)). The headline says it was lost, in big
words. The EEVEE that was out stands beside the one line that says how. Below
them, the team that came home stands fainted grey. The pack then spills three
ways:

- what THE LOCKER held flies into THE CHEST;
- what the raid found drops by the bag where they fell, the one place with
  its name under it;
- the rest falls grey out of the pack, which greys and takes a red cross.

There is no paragraph of rules. BACK TO THE ARENA is on the card from the
start. The next job's card comes in once the last thing lands, and L still
opens the full report.

As it plays: [playing-1](playing-1.png) (0.35s: the headline, the foe and the
team are up), [playing-2](playing-2.png) (1.4s: the places have risen and the
things are in the air), [playing-3](playing-3.png) (1.75s: landing), and
[playing-4](playing-4.png) (2.8s: everything has landed, the pack is greyed and
the next job is in).

Other losses on the same card:

- [after-clock.png](after-clock.png) and [after-phone-clock.png](after-phone-clock.png):
  lost to the clock. The clock at 0:00 stands where the foe would, and the
  team comes home in colour, because nobody fainted.
- [after-full.png](after-full.png): a full party lost with a full pack. Each
  pile shows two things and a +N.
- [after-full-narrow-phone.png](after-full-narrow-phone.png): the same on a
  narrow phone. The team takes a row of its own over the three places.
- [after-800x600.png](after-800x600.png): the smallest desktop window.

## Directions weighed

1. **A: the win card, mirrored (built).** The win card already shows a raid
   as pictures: the team, the pack, the chest, things flying home. A loss is
   the same picture with the pack spilling the other way. One shape for both
   endings means a player who has seen one can read the other.
2. **B: stay on the battlefield.** Leave the losing fight on screen and stamp
   the loss over it, as FireRed whites the player out. Rejected: the fight
   screen has no room for where everything went, and that is the half of the
   loss that sends a player back out.
3. **C: skip to the pit.** Go straight home and let the Raid Arena's pit show
   the loss: the cross where they fell, and the glow of what waits there.
   Rejected for now: the pit already does that, but it says nothing of what
   beat them or of what THE LOCKER saved. It is the right second beat, not
   the first.

What the best games do here: Hades sends you home and lets the house show what
you kept. Escape from Tarkov's death screen names the killer and the round
before it lists anything. Into the Breach shows the timeline you lost in one
picture. The card takes the killer first (Tarkov) and the one picture (Into
the Breach), and leaves the home part to the pit (Hades).

## How to make these again

```
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
python3 -m http.server <port> --bind 127.0.0.1 --directory <build>
node tools/playtest/lossCard.mjs http://127.0.0.1:<port>/ <dir> [--phone=portrait] [--live]
npx vite-node tools/playtest/lossReports.ts <reports>
node tools/playtest/lossFrames.mjs http://127.0.0.1:<port>/ <reports>/first.json <dir> --every=350 --for=2800
```

`lossCard.mjs` clears the origin's save first, so every run is a new player.
Serve the phone runs on a second origin (`localhost` beside `127.0.0.1`).
