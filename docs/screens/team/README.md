# TEAM: whoever is coming sits on the bench, everybody else is on the lawn

Olly, 22 Dec 2026: "Yeah, do all your picks on the half finished stuff." This is the third of the three
kit room screens, after RESCUE (`docs/screens/rescue/`) and BAG (`docs/screens/bag/`). Until now it was two
screens: YOUR TEAM on P, with a stage, a card of figures, a list and a box to type a name in, and a second
tab in THE CHEST at home with a card of its own.

**What you see.** Your Pokémon. Whoever is coming sits along the red bench by the gate, the gold place
first, and everybody else stands on the lawn in front of it.

**What you do.** One press. Press somebody on the lawn and they hop up on the bench, to the place that was
already showing them pale. Press them again and they go home to the spot they left. With six going, whoever
you ask along is held up over the one they would go in for, and the next press swaps them.

| Third raid, before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

One press, a picture every other frame:

![](hop.png)

| Later on, before | After |
| --- | --- |
| ![](before-1280x720-later.png) | ![](after-1280x720-later.png) |

| The bench is full: SNORLAX would go in for ODDISH | Up close, on E |
| --- | --- |
| ![](after-1280x720-swap.png) | ![](after-1280x720-close.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

On a phone everything to press is 44 pixels or more each way.

What went, and where it went to:

- **The card of numbers** is on E, or LOOK on a phone, and only when it is asked for: their stats as bars,
  their moves, and what they hold with one button to take it back.
- **The box to type a name in** went. Everybody is stood where you can see them, the strongest first, and a
  gold arrow turns to the next lawn where there are more than it shows.
- **THE CHEST's Pokémon tab** went. At home the same screen has one thing more: a flower at the feet of
  whoever walks about your garden, and G to send them out or bring them in.
- **Nobody moves up.** Somebody who goes leaves their place on the lawn empty, and comes home to it.

## How they were made

`tools/playtest/team.mjs` against a test-mode build of this branch and of `main`, filmed on GitHub's
machines (`tools/playtest/filmOnline.mjs`). It plays the screen as it photographs it - keys and a mouse on
the laptop, a finger alone on the phones - on four saves, and stops the film if a press does not do what it
says.
