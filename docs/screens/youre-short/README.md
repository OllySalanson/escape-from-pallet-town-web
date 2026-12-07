# Bill and Brock say You're short, as people do

Bill, on a trade the player holds part of, said "I want 1 Linen Roll and 1 Parts Crate. You are short 1 Linen Roll.". Brock, on a build the player is part way to, said "That takes 4 Parts Crates. You are short 3 Parts Crates.". With everything built, Brock said "That is the whole base built. There is nothing left for me to chalk.". Every other line either of them says is contracted; these read like receipts. They are now "You're short ..." and "That's the whole base built. There's nothing left for me to chalk.". `npm run vale` (the repo's AI-feel check) flagged all three.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with a copy of `tools/playtest/billShelf.mjs` that holds one Parts Crate and walks to the trade it puts on Bill's shelves (HM01), against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). Brock's two lines are held by `workshopTalk.test.ts`.
