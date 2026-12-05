# Free play after mission 2

The guided-missions plan, step 10: after the first two missions the whole first
ring opens, seen from the rail as the portal's cloud rolls back across the vale,
and from then on a mission is always in hand, never forced again.

**The feeling:** when THE BOLTHOLE KEY comes home and the pit's cloud rolls off the
whole vale at once, the player feels the world open up under their feet, and tells a
friend "the whole map just opened". From then on the rim card says what they are out
for, and they choose: Oak's mission, one of his jobs, or nothing.

## Home with the key: the vale opens

Before, the pit said `+2% OF GREYSTONE VALE` and showed the same cloud as ever,
though the raid's cloud had just lifted off everything but Millbrook and THE
CROSSING.

| before | after |
|---|---|
| ![before](before-home.png) | ![held](after-home-1-held.png) |

Now the pit draws what a raid is still held out of under the heavier cloud the
telescope's sealed quarters lie under (`base/pitHeldCloud.ts`), so a newcomer looking
down sees one lit village in a sea of it. The mission home lifts a step; coming home,
`GREYSTONE VALE IS OPEN` goes up and the heavy cloud rolls back off the vale from the
ground that was open, the deepest last, over 2.8 seconds (`VALE_OPEN_STEPS`). It
draws breath as it starts and the crowd roars as the last of it goes. A way in under
it stays dark until the cloud has gone off it.

| starting to roll | rolling back | open |
|---|---|---|
| ![](after-home-2-rolling.png) | ![](after-home-3-rolling.png) | ![](after-home-4-open.png) |

## The rim card: FOR

Before, a save with the first two missions home went to the rim and saw a JOB row
with THE CASE on it; OAK'S PARCEL was in hand but nowhere on the card, and the
compass went to the case.

| before: the rim | before: the raid |
|---|---|
| ![](before-the-rim.png) | ![](before-the-raid.png) |

Now the row is FOR while a mission is in hand: the mission on Oak's red ribbon first,
followed by default, then the jobs, then nothing (`hub/raidAim.ts`). Its thing is laid
on every raid whatever is chosen; what the choice changes is what the compass follows
and whether a job is carried. A mission followed in free play holds no ride: the ways
home are open as on any raid. Until Oak's Lab wakes (mission 3 home), Oak reads one
job at the rail; after, the cork board's two.

| the mission | a job instead | nothing | out for the parcel | the lab awake |
|---|---|---|---|---|
| ![](after-1-the-mission-on-the-rim.png) | ![](after-2-a-job-instead.png) | ![](after-3-nothing.png) | ![](after-4-out-for-the-parcel.png) | ![](after-5-the-lab-awake.png) |

## Scorecard

| check | before | after |
|---|---|---|
| The pit shows what a raid is held out of | no | yes, under the heavier cloud |
| Coming home with mission 2 shows the vale opening | `+2%` sign only | the roll-back, a breath and a roar |
| The mission in hand is on the rim card | no | FOR, on Oak's red ribbon |
| The player can choose the mission, a job or nothing | job or nothing | all three |
| The compass follows the choice | the job | the mission, the job or the stake |
| Only one job before Oak's Lab wakes | no, two | yes |

Benchmarks: Breath of the Wild's plateau (the paraglider moment: the whole map opens
from the place you were held in), FireRed's Oak's Parcel (the first errand after the
first town is a choice you carry, not a gate) and Hades' House contractor (what you
are out for is picked at the door and shown on it).

Rejected: a map-wide flash with the vale drawn in at once (no sense of from where);
opening the first ring one district per homecoming (the plan's plateau moment is the
whole ring at once); a glint along the rolling edge (out near the rim it crossed a
quarter of the portal in a few steps and washed it cream: kept for small lifts only).

## How these were made

Against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`)
served by `vite preview`, the "before" from `origin/main` at `add8e138a`:

    node tools/playtest/freePlay.mjs <url>/?testmode=pixels <out>
    node tools/playtest/keyRaid.mjs <url>/?testmode=pixels <out>

`freePlay.mjs` seeds a save with the first two missions handed over and checks the
rim's FOR row, the raid it sends out and the row once the lab is awake; `keyRaid.mjs`
plays mission 2 home and watches the roll-back.
