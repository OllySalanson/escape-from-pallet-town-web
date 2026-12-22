# Nobody lifted over the cloud is drawn over the person in front of them

Mission 4, played by touch on a 390x844 phone: BROCK waits at his workshop's
door with his head over a shut bank of the harbour's cloud, so he is lifted over
the cloud to stay whole (`keepFiguresWholeAtTheCloud`). The player walks up to
the tile in front of him to hand over his crate, and was drawn under him: his
boots stood on the player's hair, at the briefing and again at the hand-over.

A figure lifted over the cloud now takes with it whoever stands in front of it
with their pictures over each other (`figuresOverTheCloud` in
`src/game/base/harbourCloud.ts`), so the two keep the order they had. Somebody
buried in a shut bank in front stays buried.

The player stands on the tile before the keeper waiting at the shore, three
pieces of the cloud lifted, as the hand-over stands them.

## Close up

| | Before | After |
|---|---|---|
| Phone, 390x844 | ![](close-phone-before.png) | ![](close-phone-after.png) |
| Desk, 1200x768 | ![](close-desk-before.png) | ![](close-desk-after.png) |

## A phone held upright, 390x844

| Before | After |
|---|---|
| ![](handover-phone-before.png) | ![](handover-phone-after.png) |

## A desk window, 1200x768

| Before | After |
|---|---|
| ![](handover-desk-before.png) | ![](handover-desk-after.png) |

## How they were made

Against test-mode builds (`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of
`main` at #1801 and of this branch:

```
node tools/playtest/cloudEdge.mjs <url>?testmode=pixels <out dir> --frames=20 --device=iphone
node tools/playtest/cloudEdge.mjs <url>?testmode=pixels <out dir> --frames=20
```

These are each run's `handover-3-banks-open.png`; the close-ups are cropped
from them and enlarged. The driver also asks, every frame and for every count
of banks lifted, whether anybody is drawn over somebody standing in front of
them. Over 20 frames `main` fails at six of the eight counts: the player under
BROCK at three banks and under a clerk at six, and a regular's Squirtle over its
regular at every count from two. On this branch the full sweep (`--frames=400`)
passes at all eight.
