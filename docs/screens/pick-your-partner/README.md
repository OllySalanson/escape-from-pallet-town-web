# Pick your partner

When a new player walks up to a ball, it opens, and that one is standing there
looking at them. It should feel like being met, so that they pick who they like.

## Before

A white card came down over the top of the hall with a small picture on it and
four lines of small words: its name, its type, what it beats and its two moves.
The first thing anybody did in the game was read.

## After

- **Walk up to a ball and it opens.** Whoever is in it stands on the rail, twice
  its own size on a laptop or a small phone and three times on a tall one, and
  calls. Walk on, and it is back in its ball and the next one is out.
- **Each does one small thing of its own.** CHARMANDER's tail is alight and it
  cannot keep still. SQUIRTLE blows a bubble, and ducks when it bursts.
  BULBASAUR has a leaf land on its head, and sneezes it off.
- **FireRed's question stays,** and nothing is chosen until YES.
- **YES, and it leaps up at you** off the very spot it was standing on.
- **The other two are out on the rail to watch.** They hop as it lands beside
  you. A second later one goes over to OAK, and the other to BLUE when he comes.
- A thumb may touch the Pokémon itself, or land a tile off its ball.
- With less motion asked for they stand still, and are there and gone at once.

## The pictures

Before is on top and now is underneath.

![A small phone](before-after-small.png)

![A laptop](before-after-laptop.png)

![What each of them does while it waits](each-of-them.png)

![YES: it leaps, and the other two watch](the-other-two.png)

![A tall phone](tall.png)

![The question, on a laptop at its real size](laptop.png)

## How it was made

`tools/playtest/feel/moments/pickYourPartner.mjs`, filmed on GitHub's machines
with `tools/playtest/filmOnline.mjs` on this branch and on the `main` it was cut
from. It steps the game 30 ms a picture, so the times it prints are the game's own.
`STRAIGHT=1` is somebody who runs up to the first ball and taps OK every 180 ms.
