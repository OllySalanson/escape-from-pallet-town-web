# A Pokémon carried home fainted stands on the result grey

**When** a raid gets out with the partner fainted on the way, **the player sees** it carried home grey on the result's stage, as YOUR TEAM shows it, **and is not surprised** when Oak says it needs JOY.

## The problem

On the second session's look (9 Dec 2026), mission 4 came home with CHARMANDER fainted in the raid's last fight. The stage a raid that got out opens on stood it in full colour, LV 6! over it, as proud as the PIDGEY beside it. A minute later, at the harbour, Oak said "CHARMANDER needs JOY first. I'll walk you!". Everywhere else the game shows a fainted Pokémon (YOUR TEAM, the party slots, THE CHEST), it is grey.

## The change

`ExtractionScene.teamMarkup` marks a mate with no HP left `is-fainted`, and says so to a screen reader ("Charmander, level 6, up from 5, fainted"). The stylesheet draws its picture grey and faded with the same two properties YOUR TEAM uses for a fainted one (`filter: grayscale(1)`, `opacity: 0.6`). It still drops in with the others, and LV 6! still stands over it: it did grow.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-close.png) | ![](after-close.png) |
| CHARMANDER fainted on the way home, standing in full colour. | The same report: CHARMANDER grey and faded, PIDGEY as it was. |

## How it was made

`tools/playtest/resultMoment.mjs`, which ends a raid in the vale on a report of its own through the world's own hand-over, now has an eighth report, `fainted`: mission 4's BROCK'S CRATE home, with CHARMANDER grown from 5 to 6 and at 0 HP, and PIDGEY beside it, as the raid played on main came home. It was run at `--window=1280x720` on test-mode pixel builds of main at 058847cd9 (before) and of this branch (after); these are its `fainted-1280x720.png`. The close-ups are the same frames cropped round the line-up and enlarged twice with nearest-neighbour scaling. The "YOUR SECOND JOB" card is the driver's own save, one raid in, and is the same on both sides.
