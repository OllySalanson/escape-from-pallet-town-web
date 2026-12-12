# One drag across YOUR THINGS: square by square, pack to chest and back

The captain, 12 Dec 2026: "when I drag it over to the chest, it just does a yellow outline on the whole chest and then drops the thing in there ... I'd like the raid pack and the chest to work together so ... the yellow squares within the raid pack become yellow squares within the chest and vice versa without a big yellow square. So I'm not just like dropping it into the chest, I'm dropping it into a specific square in the chest, and vice versa." And: "say, I drag a Pokeball ... back into my chest, and there's already a Pokeball in my chest that will just stack on there, wouldn't it?"

**The feeling:** when a player drags a Poké Ball out of the pack, it goes where they put it, like a real thing in a real box.

## What changed

- **The ghost crosses over.** Carried over the other container, the thing stands on the squares it would land on there, with the thing drawn in it. It is gold where it goes and red where it won't. Its ghost back home is hidden while it is away, so there is one ghost, under the pointer. The whole container is never lit. That outline is kept only for a pack dragged onto the raid pack: that pack is worn, so the whole pack is what changes.
- **It lands on that square,** in both directions. Before, a thing from the pack went onto the chest's pile wherever it was let go, even on the Old Rod. A thing from the chest went into the pack's first free square whenever the chosen one was taken.
- **Stacking, shown and never said.** The chest keeps one pile of each kind, with no limit, because a warehouse has no size. The pack keeps one block per stack (a Poké Ball is a square). So:
  - a Poké Ball let go on the chest's Poké Balls **joins the pile where it stands**, and the ghost shows the pile's new count (×6) before the player lets go;
  - one let go on a **free square** of the chest **brings the pile to that square**: the ghost shows the new count there, and the old pile stands back as a carried piece does. The thing is always on the square it was dropped on, and the chest never holds two piles of one kind to hunt through;
  - one let go on **another thing**, in either container, is red, shakes and is refused, as a block moved inside the pack is. A refused ghost shows the thing alone, never a count it won't make;
  - a whole stack moves at once, as the pack already moved one: the chest has no part piles to split.
- **Only the thing moved moves.** A Poké Ball dragged out of the pack used to make every Potion after it step along a square, because the pack packed itself again. Now the square it left is the one that empties, and BACKSPACE does the same. The chest holds its layout the same way when something leaves it or lands in it.
- **The card under the screen names what is in hand.** A drag's first move could cross another thing before it took the one pressed, and the card said SUPER POTION with a Poké Ball in hand. Hovering answers for nothing while a press is down.

The keyboard is unchanged: ENTER on a thing in the chest still packs it, and BACKSPACE takes one out. On a phone a finger drags exactly as a mouse does. A finger refused keeps the thing in hand, as in the pack.

## Before and after, 1280x720

`main` on the left, this change on the right. Each picture is taken with the thing still held over its square.

| | before | after |
|---|---|---|
| A Poké Ball from the pack onto the chest's Poké Balls | ![](before-1280-01-join-held.png) | ![](after-1280-01-join-held.png) |
| ... onto a free chest square | ![](before-1280-03-move-held.png) | ![](after-1280-03-move-held.png) |
| ... onto the chest's Old Rod | ![](before-1280-05-refuse-held.png) | ![](after-1280-05-refuse-held.png) |
| A Poké Ball from the chest onto a chosen pack square | ![](before-1280-07-pack-held.png) | ![](after-1280-07-pack-held.png) |

After letting go: ![joined](after-1280-02-join-landed.png) ![moved](after-1280-04-move-landed.png) ![packed](after-1280-08-pack-landed.png)

From the chest onto a pack square already taken: ![taken](after-1280-09-pack-taken-held.png)

## A phone held upright, by finger (412x915)

| | before | after |
|---|---|---|
| Onto the chest's Poké Balls | ![](before-phone-01-join-held.png) | ![](after-phone-01-join-held.png) |
| Onto a free chest square | ![](before-phone-03-move-held.png) | ![](after-phone-03-move-held.png) |

After: ![](after-phone-02-join-landed.png) and, from the chest onto a chosen pack square, ![](after-phone-07-pack-held.png) ![](after-phone-08-pack-landed.png)

## How it was made

`node tools/playtest/packChestDrag.mjs <test-mode build url> <out dir> [--window=1280x720 | --device=portrait] [--port=N] [--live]`, against `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this change. It drags with Chrome's own mouse, or with its own touch events under `--device=portrait`. It checks each step: the ghost is on the square, there is only one, it shows the count, it is gold or red, the card names the thing, and it lands where it was let go or stays put. On this change it passes 27 of 27 at 1280x720 and on the phone, and with `--live` on a plain build at real speed. On `main` it fails 13, the same faults the captain met. `main`'s phone run stops at the pack step because the chest had taken every Poké Ball, so there is no phone "before" for that step.
