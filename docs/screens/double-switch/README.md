# Switching in a double battle

Olly, 1 Dec 2026: "when I'm having a double battle with my Pikachu and Rattata
at the moment, I change my Pokemon, I can only change my first Pokemon, the
Pikachu".

The double battle's menu belonged to the whole side. POKéMON always swapped the
left-hand Pokémon, the right-hand one lost its turn to the swap, and the
right-hand one was only ever shown its moves, never POKéMON or ITEM. A switch
also redrew the slot before "PIKACHU, come back!" was read, so the line was read
over the Pokémon replacing it.

Now each of the two is asked in turn, as FireRed asks: "What will PIKACHU do?",
then "What will RATTATA do?", each over its own FIGHT, POKéMON and ITEM, and the
one being asked bobs a pixel with its plate. A switch is that Pokémon's action,
played as the turn starts. "RATTATA, come back!" fades RATTATA out red and takes
its plate away, and PIDGEY lands on "Go! PIDGEY!".

| before | after |
|---|---|
| `before-desktop-1-first-menu.png`: one menu for the side, naming nobody | `after-desktop-1-first-menu.png`: "What will PIKACHU do?" |
| `before-desktop-2-the-right-one-asked.png`: RATTATA is shown its moves and nothing else | `after-desktop-2-the-right-one-asked.png`: "What will RATTATA do?", with its own POKéMON and ITEM |
| `before-desktop-3-pokemon-from-the-only-menu.png`: POKéMON swapped PIKACHU, and PIDGEY was already drawn while the line still said "PIKACHU, come back!" | `after-desktop-3-team-for-the-right-one.png`: the team, opened on RATTATA |
| `before-desktop-4-after-the-turn.png`: RATTATA never acted that turn | `after-desktop-4-come-back.png`: "RATTATA, come back!", with RATTATA and its plate gone |
| | `after-desktop-5-go.png`: "Go! PIDGEY!", PIDGEY landed with its plate |
| | `after-desktop-6-after-the-turn.png`: PIKACHU's move was played too, and the next turn asks PIKACHU |
| `before-portrait-1-first-menu.png`, `before-portrait-2-the-right-one-asked.png`: the same on a phone | `after-portrait-*.png`: the same on a phone, every press a tap on the row |

`after-desktop-real-speed-come-back.png` is the plain game at real speed (WebGL,
the loop running), taken on the "come back!" line.

## How they were made

Against the dev server (`npm run dev`), a double battle started from the title
with PIKACHU, RATTATA (14/26 HP), PIDGEY and CATERPIE against MISTY's STARYU and
HORSEA:

```bash
node tools/playtest/doubleSwitchShots.mjs http://localhost:<port>/ <out dir> --device=desktop --label=after
node tools/playtest/doubleSwitchShots.mjs http://localhost:<port>/ <out dir> --device=portrait --label=after
```

`--device=desktop` presses keys in a 1280x800 window; `--device=portrait` is a
412x915 phone at its own pixel ratio, played by touch. Frames are taken on a
paused loop in `?testmode=pixels`, except the "come back!" frame, which lets the
loop run for a second, because Phaser's tweens run on the wall clock. The
"before" frames are the same script against `main` at 11a04ebc;
`before-desktop-3` and `-4` chose POKéMON from the old menu instead of FIGHT.

`tools/playtest/doubleSwitch.mjs` plays every case by keys and checks it: the
left one switched, the right one switched, both in one turn, the same Pokémon
refused for both, B on the second menu taking the first answer back, and ITEM
from the right one's menu.
