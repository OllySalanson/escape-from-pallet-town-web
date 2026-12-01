# THE SUNKEN QUARTER, gone over

The captain, 1 December 2026: "the sunken quarter I think it needs some work ... it's too
cluttered. Like the top promenade, I can't walk all the way through it because there's like a
blue bazaar in the way. And then there's just too many crates and barrels that are kind of
getting the way. You can't go in the houses. There isn't any grass here. So I don't really
understand what the purpose of this area is."

**The feeling it is drawn for:** when a raid comes off the long jetty onto the Old Quay in the
rain, the quay and the high street pull it straight down to the sandbags where Boatswain Cragg
waits, with the drowned roofs beyond him; on the way there is a market to walk through, doors
that open, and a smugglers' path down the cliff through the sea-grass where the Coast's swimmers
are caught. What a player tells a friend: "past the boatswain there's a whole town under the sea,
and you can go in the houses."

Nothing outside the Sunken Quarter's 64x64 was touched, except the two trainers who stand in it
(`trainers.ts`: Cragg and Diver Coral moved off the streets) and the vale's room limit
(`maxAreas` 64 to 80, for the new doors).

## What a pair could reach, before and after

Red is ground only one walker can reach: a pair (two abreast, which is what a street is) cannot.
Orange is where somebody stands. Before, **44 places could not be reached two abreast**: a pair
could not get past the foot of the jetty, because barrels, a crate pair and a sack filled the
quay and the Harbourmaster stood on the upper street. After, none.

| Before | After |
|---|---|
| ![](pair-reach-before.png) | ![](pair-reach-after.png) |

The Old Quay up close (the "blue bazaar" is the striped stall, which stood across the promenade):

| Before | After |
|---|---|
| ![](quay-before.png) | ![](quay-after.png) |

The drowned town, past Cragg (people red, Pokemon yellow, signs white, finds green):

| Before | After |
|---|---|
| ![](drowned-before.png) | ![](drowned-after.png) |

The whole quarter: `whole-before.png`, `whole-after.png`.

## What it is for now

1. **The fish market on the Old Quay**, where a raid lands. The market, moorings and cargo stand
   along the quay's lip with their backs to the sea; the promenade behind is three wide and clear
   from the west steps to the east end.
2. **Two streets of doors that open.** Every door on the dry half opens on somebody or something:
   Mr Ledger's, Mrs Tide's (Mr Tide sat on the boxes), the Tide House, the Harbour Office,
   Grandad Finch's (the Young Angler's grandad, whose bedroom is under the harbour), the Sand
   Store, THE HIGH WATER (a pub, its landlord), the Warden's Post and the Shipwright's.
3. **The smugglers' path**: boards down the cliff foot from the lower street to the shingle and
   round to Smugglers' Cove, past a Lookout and beside a sea-grass bed. Before, the shingle was a
   dead end to anybody who had not beaten Cragg; now it is the way round to the cove, and from the
   cove the way up to him. It is a named place of its own, so nothing only found behind Cragg is
   laid on it.
4. **Sea-grass**: tall grass in the sea, as FireRed's Route 21 has it, rolling the Coast's own
   table (Tentacool, Horsea, Goldeen, Staryu, Poliwag). One bed beside the smugglers' path, before
   Cragg; two drowned gardens and the mansion's grounds behind him.
5. **Cragg on the sandbag line**: he stands beside the barricade across the high street, with his
   gang and their sandbags along the line, rather than on the street in front of it. His fight, his
   badge and both his doors are unchanged.
6. **The drowned town**: the roofs that stand in the sea are doorless, so none promises a way in;
   the two doors there both open: the Mayor's House (the Old Mayor, who has not resigned) and Number
   Nine, Market Street (the house Mr Ledger still pays rates on, with the Krabby in it). Diver Coral
   and Diver Ames work off a stage out over the gardens instead of standing on the high street.

## The passes (`docs/agents/area-passes.md`)

| # | Pass | Before | After |
|---|---|---|---|
| 1 | Looks | Barrels, crates and sacks on the walking lines; a fence along the back of the quay | Cargo on the quay's lip and the sandbag line; no fence |
| 2 | Walkability | 44 places a pair could not reach; the promenade cut by the striped stall | Every place reached two abreast; promenade and every street clear their whole width |
| 3 | Spacing | Houses one tile apart | Alleys two wide or none |
| 4 | Finding your way | The quay did not lead anywhere in particular | Jetty, quay, high street, sandbags: one line to Cragg |
| 5 | Flow | The shingle a dead end before Cragg | The smugglers' path loops the lower street to the shingle and the cove |
| 6 | Reward | Three rooms | Eleven rooms, eight new finds, sea-grass encounters both sides of Cragg |
| 7 | Life | People on the streets | People on kerbs, in gardens, in the rooms; nobody on a street |
| 8 | Danger and pace | Trainers on the streets | Trainers off the walk (`coastQuarter.test.ts`); the sea-grass is the danger you choose |
| 9 | Character | A town the sea took | The same, now with a market, a pub, the smugglers and the gardens gone to sea |
| 10 | Fit in the window | Landing boxed in by barrels | Landing on the quay, every heading stopped within four steps |
| 11 | Building placement | A house door opening into the sea | Every door on a street; drowned roofs doorless |
| 12 | Density | Clutter on the walking lines | Everything at the edges of the walk |

## How these were made

- `whole-*.png` and `drowned-*.png`: `npx vite-node tools/mapcraft/see.mts -- <program> <export>
  <out.png> [x y width height]`, the before against `main` at f85f9709.
- `pair-reach-*.png` and `quay-*.png`: the same picture (`tools/mapcraft/picture.mts`) tinted from
  a walk of the stitched vale two abreast (`walkedTwoAbreast.testkit.ts`, with every figure on every
  tile of its beat and the quarter's `trainers.ts` trainers standing), by a scratch script; the
  same walk is what `tools/mapcraft/worlds/greystoneVale/sunkenQuarter.test.ts` asserts.

## Directions considered

- **Thin it out**: take half the props away and leave the layout. Rejected: it answers "cluttered"
  and nothing else, and the captain also asked what the place is for.
- **A flooded quarter you wade**: shallows everywhere, streets gone. Rejected: shallow water is
  walkable ground with no encounters, so it would be a big empty floor, and the drowned streets
  are what the place is named for.
- **Chosen: a place with three jobs** - the market where you land, the smugglers' path through the
  sea-grass, and Cragg's sandbag line with the drowned town past it - and every door open.
