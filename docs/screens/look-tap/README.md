# A tap on LOOK looks

The pad's LOOK chip on a raid sends L down and up, as every chip does. The
raid reads the look as a press (`KeyPresses.justPressed`), but it never
watched the L key the way it watches every other raid key
(`WorldScene.bindControls`). An unwatched press that goes down and up between
two frames is lost, so a finger's tap inside one slow frame bought no
1.2-second look: the map named nothing, and the chip looked dead. A held L on
a keyboard still worked, because it is still down when the next frame reads it.

`look-tap-740x308.png`: Millbrook's square on a narrow Android held sideways
(740x308, `--device=narrow-landscape`), LOOK tapped by a finger, 300ms on.
Before, nothing speaks. After, MILLBROOK CENTER and the ₽10 by the stall are
named.

| | look timer on the frames after the tap |
| --- | --- |
| before | 0, 0, 0, 0, 0, 0 |
| after | 1200, 1091, 983 |

`src/game/scenes/keyPressWatch.test.ts` holds both WorldScene and BaseScene
to the rule: every control a scene asks `justPressed` about is in its watch
list. Run against main, it names `look`.

## How it was made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) served
locally. The page was opened as `narrow-landscape` from `tools/playtest/phone.mjs`,
then deployed to the vale with `tools/playtest/deploy.mjs` as `pickUp.mjs` does.
The LOOK chip was tapped with `touchTap` (an 80ms touch), and a screenshot
taken 300ms later. The look timer was read from `WorldScene.lookMs` on each
`updateRaid`. Software rendering at three device pixels per CSS pixel runs
about ten frames a second, the slow frame a busy phone also has.
