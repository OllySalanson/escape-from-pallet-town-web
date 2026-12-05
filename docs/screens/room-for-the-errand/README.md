# Room for somebody's lost thing

Found playing the first hour as a brand-new player on a phone (412x915) and at
1280x720 from a fresh save, 5 Dec 2026 (the guided-missions plan, step 13).

**The feeling:** a newcomer who grabbed everything on the way still walks home a
hero with Joy's bag, and finds the potions they had to drop lying where they stood.

## What the newcomer met

A newcomer takes everything they walk over, which is what Oak told them to do
("grab what you can"). On the phone that filled the pack before MILLBROOK, and
Joy's MEDICINE BAG, the one thing the raid was for, said "No room". The ride home
waits for the bag, so the newcomer either learns the pack screen on the spot or
stands there with the clock running. The driver stood there until the raid ended.
On the way out, each full-pack refusal stopped them with a box on every tile, the
same RADIO VALVE twice.

| before: the bag refused | after: room made for it |
|---|---|
| ![](before-no-room.png) | ![](after-put-down.png) |

The whole phone screen, before and after: [before](before-phone.png), [after](after-phone.png).

## What changed

- A mission's or a favour's thing is never refused for room. The pack puts down
  as little as makes room, where the player stands: the workshop's materials
  first, then money, then whatever frees the most squares. It never puts down
  another errand's thing, and it says what went ("You put down 2 POTIONS to make
  room for the MEDICINE BAG. It's on the ground here.").
  `world/roomForErrand.ts`, `WorldScene.makeRoomForAnErrand`.
- A piece the pack refused says so once. Walked over again it says nothing;
  SPACE on it still asks. `WorldScene.refusedLootIds`.

This is the same promise a prize already had: Koga's TM is never refused, and
money is put down to make room for it (`makeRoomWithMoney`).

Benchmarks:

- Resident Evil 4's attaché case: a key item never competes for case space.
- FireRed's KEY ITEMS pocket: Oak's Parcel can never be refused for room.
- Escape from Tarkov: the stash is a choice for loot, never for quest items, which
  have their own pocket.

Rejected:

- A separate key-item pocket. The pack is the game's Tarkov moment, and a
  mission's thing taking room is a choice worth having.
- Opening the PACK screen on the refusal. It is a menu where a moment should be,
  and the clock runs through it.
- Refusing and leaving it to the compass. The newcomer cannot tell what to drop.

## Scorecard

| check | before | after |
|---|---|---|
| A full pack meets Joy's bag | "No room", the raid never ends for a non-reader | taken, 2 Potions put down underfoot |
| Boxes walking home past refused pieces | one per tile, repeats | one per piece |
| The result screen says what was put down | - | "Put down to make room: 1× Cable coil" |

## How these were made

Against test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`)
served by `vite preview`, "before" from `origin/main` at `74ad32ec2`:

    node tools/playtest/firstRaid.mjs <url>/?testmode=pixels <out> --phone=portrait --dpr=1 --shots --catch --full-pack

`--full-pack` fills the pack with Potions before the walk to the bag, so the
moment is met every run. Without it, whether the pack fills depends on the raid's
rolls; one phone run in four filled it.
