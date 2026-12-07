# PALLET BLOCKS played by touch

On a phone, THE CONSOLE's PALLET BLOCKS is played through the touch pad: the d-pad, OK, BACK and the tray's HOLD. The game itself only knew a keyboard:

- its help bar named keys a phone does not have (`Z X TURN  C HOLD  SPACE DROP  P PAUSE`, `CLICK HERE TO PLAY`);
- its GAME OVER ignores Space on purpose, so that a drop still being hammered does not skip it, and on a phone OK is Space: PLAY AGAIN could never be chosen;
- a new high score asked for a name to be typed, and a canvas raises no keyboard on a phone, so the score could only be thrown away.

PALLET BLOCKS now has a `touch` option ([OllySalanson/pallet-blocks#4](https://github.com/OllySalanson/pallet-blocks/pull/4)). THE CONSOLE passes it in touch play and keeps it in step when the player picks up a keyboard or puts it down. With it, the help bar names the pad's buttons, OK chooses on GAME OVER, and a name is spelt with the d-pad, as an arcade cabinet takes initials.

| | |
|-|-|
| `before-and-after-360x740.png` | A 360x740 phone, played only by touch. Top row: main. Bottom row: this change. Title, play, the name box after d-pad presses, then OK, then OK again. |
| `spelling-a-name-360x740.png` | Spelling BD: UP, UP; RIGHT, UP x3, RIGHT, DOWN; LEFT. |

Made by a short driver against test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`), with `tools/playtest/phone.mjs`'s `narrow` device. It names nobody (CANCEL at the name box), starts PALLET BLOCKS with the pad's OK, and drops pieces until the name box's cream covers the middle of the well. Then it spells with the d-pad, saves with OK, and presses OK on PLAY AGAIN. The pictures are the game's screen cropped out of each phone shot.
