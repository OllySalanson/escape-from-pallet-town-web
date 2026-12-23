# The partner out of its ball at the rail

Since 23 Dec 2026 the ball is no longer thrown: the partner is already out, and leaps up at the player off the rail (`docs/screens/pick-your-partner/`).

When a new player says YES to their first Pokémon, they see the ball thrown and
the Pokémon pop out at their heel. It should feel like the game handed them a
friend, not like it reloaded.

## Before

![Before: YES fades to black and the hall comes back a third of a screen lower, the partner already standing there](before.png)

YES faded the hall to black. The hall came back with the camera a third of a
screen lower, the talk box gone from the foot of the screen, CHARMANDER already
standing there, a pack suddenly on the player's back and BLUE's ball missing
from the rail until he walked up for it. The warmest moment of a new game was
a reload.

## After

![After: the same view throughout; the ball tumbles from the rail to the heel and opens with the partner in it](after.png)

![Close-up: the ball lifts off the rail, turns a quarter at a time, lands with a hop, and the partner comes out white in a ring of sparks, then says hello](after-close-up.png)

There is no fade, and the view stays where it was chosen under. The ball that
was looked at is tossed down from the rail to the player's heel. It turns a
quarter at a time, in whole pixels, as FireRed's ball does, and lands with a
little hop. Then it opens: the partner stands there white for a few frames, as
a FireRed send-out is, in a ring of eight sparks that shrink a pixel at a time.
Then it shows in its own colours, hops and says hello. "You received
CHARMANDER" comes up in the box along the foot, where the question was. The
other two balls stay on the rail. The player keeps the look they chose in
until their first step, when the pack goes on with the turn and the view eases
back down on its spring, 2 pixels a frame at most.

All of it takes 0.98 seconds from YES to the fanfare.

## Other ways considered

- **Keep the fade, but hold the camera.** This takes away the jump, but it
  still cuts the moment in two, and the partner is still just there.
- **Oak hands the ball over in the box, then the partner fades in at the heel.**
  This is FireRed's table, but every later partner arrival in the harbour
  already fades in, so this one, the first, would be the plainest.
- **The ball thrown from the player's hand.** This needs a throwing pose the
  figure sheets do not have. The ball came from the rail, so it goes from the
  rail.

## How it was made

`tools/playtest/partnerSendOut.mjs` against a `?testmode=pixels` build
(`VITE_EPTW_TEST_MODE=pixels npx vite build`, served with
`python3 -m http.server`), with `--before` on a build of `main` at 7ed2eb13d.
It plays a new game to the middle ball on stepped 60fps frames and says YES.
It photographs every third frame for a second and a half, then each line Oak
and BLUE say, then the first step. The strips are frames 0, 50, 150, 250, 400,
550, 700 and 1000 ms after YES, cropped round the rail at the game's own pixels
and doubled; the close-up is 0 to 850 ms at six times. On the after build the
driver also checks that the frame after YES is not black, that the camera has
not moved, that the partner is out, that the first box is along the foot, that
the pack goes on with the first step and that the view comes back down by no
more than a few pixels a frame. A real-speed pass on a plain production build
showed the same.
