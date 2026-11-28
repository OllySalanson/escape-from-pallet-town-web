# GIOVANNI, the one hard hunter

From a save's fifth raid, GIOVANNI keeps a district beside the landing. His Pokémon stand a level
above yours, and two above after three minutes. The five ordinary hunters stay below you, as the
captain asked on 23 Sep 2026. Nothing here existed before, so there is no "before" picture: before
this change no hunter was ever above the party, and none was warned of from far off.

| Picture | What it shows |
| --- | --- |
| `final-check.png` | The final check before the jump: GIOVANNI drawn under the pack in the warning colour, his lead at Lv 15 against your Lv 14. |
| `giovanni-on-screen.png` | GIOVANNI at THE CROSSING, on patrol, standing in his Rocket-red ring eight steps from the player. His sting had already played at 22 steps. |
| `giovanni-fight.png` | The catch: his Meowth at Lv 15 against a Lv 14 Bulbasaur, and FLEE -40s on the menu. |
| `after-flee.png` | After FLEE: GIOVANNI blind for 20 seconds in his ring, the raid 40 seconds shorter. |

## How they were made

Against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build`, served under its Pages
path), with `tools/playtest/hardHunter.mjs` at the pixel window:

```
node tools/playtest/hardHunter.mjs <build url>?testmode=pixels <out dir> --insertion=greystone-vale --level=14 --seed=1 --rim
node tools/playtest/hardHunter.mjs <build url>?testmode=pixels <out dir> --insertion=greystone-vale --level=14 --seed=1
node tools/playtest/hardHunter.mjs <build url>?testmode=pixels <out dir> --insertion=greystone-vale --level=14 --seed=1 --flee
```

Seed 1 lays him at THE CROSSING, east along the open road from Mill Square. What the three runs printed
on 28 Nov 2026:

- Oak's radio (O): "Careful: GIOVANNI of TEAM ROCKET is out, to the east, 67 steps away. His
  POKéMON stand above yours. Go round him, and run if he catches you."
- The sting played at 22 steps, while he was still on patrol and had not seen the player.
- Fought with the best move each turn (Vine Whip), Bulbasaur won with 26 HP of 36 left (the raid
  carried on, and he stayed beaten). Fought with Tackle alone, the same Bulbasaur lost twice, and
  the raid was lost as any wipe is.
- FLEE broke away: "GIOVANNI lost your trail and holds off for 20s. Breaking contact cost 40s of
  raid time."
