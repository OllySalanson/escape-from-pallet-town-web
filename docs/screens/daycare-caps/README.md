# The DAY-CARE MAN names your Pokémon in capitals

He was the last keeper at base to name a Pokémon in sentence case (found by the missions-after worker): "Your Pidgey has grown a lot.", "Your Rattata has fainted!", "Fine, I'll look after your Pidgey for a while.", "Do you want Pidgey back?", and "Pidgey is Lv 6 now. It learned Gust." as he hands it back - and his screen's help line said "Leave Bulbasaur with him." under its own LEAVE BULBASAUR button. Every name he says, and every move he says it learned, is now in the capitals the boxes before and after name them in (`fireRedCaps`, `hub/dayCare.ts` and `hub/dayCareView.ts`), as Joy's question is. The caption over him in the yard, "Raising Pidgey · Lv 7", stays as captions are.

| Before | After |
|---|---|
| ![](before-choose.png) | ![](after-choose.png) |
| ![](before-left.png) | ![](after-left.png) |
| ![](before-grown.png) | ![](after-grown.png) |

Taken with `node tools/playtest/dayCare.mjs <url> <dir>` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before, on main's copy of the driver) and with it (after). The driver and `inRoomTalk.mjs` pin the new words.
