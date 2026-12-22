# A hurt partner looks hurt

Your partner trotted along behind you on 1 HP exactly as it did on full. The only thing that told you was a box from Oak over the game:

> OAK: CHARMANDER's hurt! PACK (B) has a POTION.

Now you can see it.

- **Below half its health** it pants: its body sinks and rises on its feet, a bead of sweat flies off with every breath, always on the side away from you, and it drops a step behind.
- **At a quarter or less** it hangs its head, pants quicker, throws two beads one after the other and trails further.
- **Healed**, it hops, and it is at your heel again.
- **Stand still with a Potion in the pack** and it thinks of the Potion, and the PACK button turns gold and shakes, until the first time you open your pack.

Round THE HARBOUR it pants, sweats and trails just the same. The thought and the gold button are only for raids.

## Before and after

| Before | After |
|---|---|
| ![laptop, before](laptop-before.png) | ![laptop, after](laptop-after.png) |
| ![phone, before](phone-before.png) | ![phone, after](phone-after.png) |

Moving, on the same road, at 40% and at 15% of its health:

| 40%, before | 40%, after | 15%, after |
|---|---|---|
| ![](clip-before.png) | ![](clip-hurt.png) | ![](clip-spent.png) |

| Given the Potion | Round THE HARBOUR at 15% |
|---|---|
| ![](clip-potion.png) | ![](clip-harbour.png) |

When Oak rings at the same time, both keys are gold: his wears his face, PACK keeps its own look, and answering him leaves PACK lit. Where the screen has room for one button only, it is PACK, and Oak's face over the game says he is calling.

| Both at once, on a phone | On a laptop |
|---|---|
| ![](phone-with-oak.png) | ![](laptop-with-oak.png) |

## How it was made

```
node tools/playtest/hurtPartner.mjs <pixels test-mode build url> <out dir> [--only=raid,both,potion,harbour] [--phone] [--still] [--before]
```

It walks the same eight tiles at full, 40% and 15% health and fails if the partner does not trail, takes too long to catch up, slows the walk or puts a box up. The walk took 1,122 ms at all three.
