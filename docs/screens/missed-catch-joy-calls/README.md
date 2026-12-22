# Every ball missed, and JOY still rings in

The whole-jobs bug hunt, 12 Dec 2026, F2. A ten-year-old on their first raid threw a BALL at the
PIDGEY straight away, at full HP. All three broke free. At full HP one throw in three holds, so this
happens to about three ball-first newcomers in ten. They ran.

On `main` Oak said "Out of BALLS! Just follow the compass." and the compass turned to a MEDICINE BAG.
Nothing said whose bag it was or why. JOY's call, which gives the bag after a catch
(`docs/screens/first-catch-joy-calls/`), never played. The win card then named MISSION 1 for a nurse
the player had never met.

Now, when the catch is over without one, JOY rings in all the same. That covers every ball missed
("Out of BALLS - but JOY needs help!") and no other PIDGEY left to try ("No catch - but JOY needs
help!"). Her two lines are the ones she says after a catch, on her own plate, and her last word
stamps MISSION 1 (`missedCatchCallsTheKeeperLines` in `src/game/world/firstCatch.ts`).

| Before: out of balls | After: Oak's word |
|---|---|
| ![](before-out-of-balls.png) | ![](after-1-oak.png) |

| After: JOY says why | After: her last word stamps MISSION 1 |
|---|---|
| ![](after-2-joy-why.png) | ![](after-3-joy-gives.png) |

## How they were made

Each picture is a new save played from the title by `tools/playtest/firstRaid.mjs` with `--catch --miss`.
That flag throws every ball at the PIDGEY at full HP and rolls each throw's shakes high, so all
three break free. Then it runs. Both runs used a test-mode build
(`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) at 1280x720:

```
node tools/playtest/firstRaid.mjs http://127.0.0.1:<port>/ <out> --window=1280x720 --shots --catch --miss
```

The before picture is the same run on the commit before this change.
