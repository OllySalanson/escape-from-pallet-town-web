# An upright phone has no band between the game and its keys

The brief, 5 Dec 2026: on a phone held upright there was a tall empty band between the game picture and the touch pad. On a 412x915 phone it was 90 pixels; the game stopped growing at 25 tiles down (`MAX_UPRIGHT_STAGE_HEIGHT` was 400) while the room over the pad went on.

An upright screen may now be 30 tiles down (480 game pixels). On a 412x915 phone the game is 360x464 game pixels, and what is left between it and the keys is the 32-pixel gutter every shorter phone already had. A 390x844 phone grows from 400 to 460, a 360x800 one from 400 to 422; a short phone (375x667) and anything on its side is unchanged.

- **The battle** stands on the screen's foot as before, with more sky carried up over it (`BACKDROP_SKY`, 128 to 192 of the art's rows).
- **The title's town** is 31 rows deep, grown upward so the main street stays its foot.
- **A third row of the pad's keys** stood in that band. A screen naming more than eight keys now draws its two rows of keys smaller (`chipHeightIn`) on a tall phone, as a short phone always did.

| | |
|---|---|
| 412x915, before: title, harbour, raid, battle | ![](phone-before.png) |
| After | ![](phone-after.png) |

Made with `tools/playtest/phoneTour.mjs --device=portrait` against `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of the branch (served by `vite preview`, built with `--base=/`), the four shots each scaled to a third with ffmpeg and set side by side.
