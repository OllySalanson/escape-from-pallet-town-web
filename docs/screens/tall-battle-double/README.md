# A double battle on a tall phone stands on field, not under sky

The phone hunt, 6 Dec 2026. #1350 deepened a single battle on a phone held upright, standing the
foe further back across more field, but a double battle's two pairs have no band of field clear of
both (their platforms overlap in the rows between them), so a double stayed as composed: at 412x915
its two pairs and the foes' plates stood under a band of plain sky about 150 game pixels deep.

Now a double deepens the field behind both pairs instead (`FIELD_BEHIND` in
`src/game/scenes/battleBackdrop.ts`: the art's rows from under the horizon's hills to the foe's
platform). Neither pair moves; the horizon rises, and the foes' plates stand on field. Each far
band gets more rows in the order it was painted, exactly as the single battle's field between the
platforms does, so nothing new is drawn. Landscape and desktop are unchanged (`battleDepth` is
flat there).

| Before (`main`) | After |
| --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) |

## How it was made

A throwaway driver on a `VITE_EPTW_TEST_MODE=pixels` build, on `DEVICES.portrait` from
`tools/playtest/phone.mjs`: `deploy` with `--team=pidgey:9` beside BULBASAUR (a double needs two on
each side), then a trainer from the map put into a double with two in his party. The "before" is
the same driver against a build of `main`'s `BattleScene.ts` and `battleBackdrop.ts`.
