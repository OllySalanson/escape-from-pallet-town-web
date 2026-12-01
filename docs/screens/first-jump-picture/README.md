# The first jump asks with a picture

The captain, playing as a new player on 1 Dec 2026: "I don't like on Pallet Town
when it says Charmander off the bench, three Pokeballs off the rack, three potions
safe in the locker, jump in. I'm a new player ... I have no idea what any of that
means. How can I make a decision off of something that I don't know what it means?"

A new save picks its partner at the rail and jumps from there, so it has never
stood at the bench, the rack or the locker (they are in the tunnel behind it).
The question named all three.

**The feeling:** at the rail, before the first jump, the player sees Charmander,
three Potions and three Poké Balls going over and two Poké Balls staying home, and
jumps feeling packed, not quizzed.

| Before | After |
|---|---|
| ![before](before-1280x800.png) | ![after](after-1280x800.png) |

- **Green plate, behind the padlock:** what comes back whatever happens - the
  partner and the Potions locked away.
- **Red rim, behind the pack:** the pack and what is in it, which a lost raid takes.
- **Grey plate, behind the house:** what stays at home (two of the five Poké Balls
  a new save is given).
- No words at all; JUMP IN / NOT YET as before, the cursor on JUMP IN.
- The things land on their plates one after another as the box comes up (all at
  once under reduced motion).
- The colours are YOUR THINGS' own (`--safe`, `--safe-wash`, the red rim of a
  member at risk), so the screen that says all this in full later is already
  familiar, and the held breath that follows stamps AT RISK in red and SAFE in
  green over the same things.

**A fix on the way:** the portal (the pit seen whole, with the landing's name) is
meant to open behind this question, in the room it leaves. It was measured as the
room *above* the box, and here the box sits at the top of the screen (the player
stands low), so it had no room and never opened: the before picture is the dark
hall. It now opens above or below the question, whichever is bigger.

Also: [800x600](after-800x600.png), and the same moment on a normal build at real
speed and 60fps (`after-real-speed-1280x800.png`).

## Directions weighed

1. **The picture in the box (built).** Fastest to read, says exactly what is going
   and what is not, and stays FireRed's box.
2. **Packed in front of you:** the balls arc into the pack on the player's back and
   the Potions drop into a locker that clicks shut. Richer, but it adds seconds to
   every first jump and still needs a picture to say what stays home.
3. **No question; the held breath is the question:** the stamp that follows the jump
   waits for a key. It would remove the NOT YET the critic asked for.

## How it was made

A fresh save on a test-mode build (`VITE_EPTW_TEST_MODE=1 npx vite build`), served
under the Pages path and played by `tools/playtest/firstRaid.mjs` up to the rail,
stopping at the question (`?testmode=pixels`, 1280x800 and 800x600). The real-speed
picture is a plain build with real key presses.
