# A dawn raid stays DAWN past 7 am

A player of the first-hour usability test of 12 Dec 2026 jumped at about
seven in the morning, and part-way through the raid the clock chip turned from
DAWN to DUSK. The raid's light is fixed as it leaves, but the chip asked the
real clock every frame whether the twilight was the morning's.

Now whether it is dawn is written into the raid as it leaves
(`RaidConditions.dawn`, `src/game/world/secrets.ts`), beside its light, and the
chip reads it from there (`raidDawn`, `src/game/scenes/raidHud.ts`).

| | 6:58 am, just landed | 7:01 am, same raid |
|---|---|---|
| before, laptop | ![](before-0658.png) | ![](before-0701.png) |
| after, laptop | ![](after-0658.png) | ![](after-0701.png) |
| before, phone | ![](before-phone-0658.png) | ![](before-phone-0701.png) |
| after, phone | ![](after-phone-0658.png) | ![](after-phone-0701.png) |

Made with `tools/playtest/dawnRaidClock.mjs` against two
`VITE_EPTW_TEST_MODE=pixels` builds (`npx vite build --base=/`), `main` for
before and this branch for after, each served with `python3 -m http.server`:

    node tools/playtest/dawnRaidClock.mjs http://127.0.0.1:5801/ docs/screens/dawn-raid-clock after
    node tools/playtest/dawnRaidClock.mjs http://127.0.0.1:5801/ docs/screens/dawn-raid-clock after-phone --phone=portrait

The driver sets the page's clock to 6:58:30 before the game loads, deploys a
new save, photographs the chip, moves the clock on three minutes and
photographs it again.
