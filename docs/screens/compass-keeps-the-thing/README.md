# The compass stays on the thing until you have it

A player was sent to fetch BILL's OLD AMBER on mission 6. On the way a hunter turned up, and the
compass gave up on the amber and showed the way home, with more than three minutes left and nobody
near enough to touch them. They came home without the one thing they had gone for.

It used to do that whenever the hunter was nearer than the thing. It never does now
(`WorldScene.raidWay`, `src/game/scenes/huntedMissionWay.test.ts`): the arrow and its picture stay on
the thing until it is in the pack, and only the last minute, or the clock run out, turns them home.

Each picture is the same raid at the same second, before on the left and after on the right.

- `laptop.png`, 1280x720: a hunter eight steps off, the amber 40.
- `phone.png`, 412x915, and `small.png`, 375x667: a hunter four steps off, and the amber six. You can
  see it from where you stand, and the compass used to point you away from it.

How to make them again: `tools/playtest/huntedMission.mjs` with `--nearer`, `--seed=9` for the laptop
and `--seed=1` with `--device=portrait` and `--device=small` for the phones (`tools/playtest/README.md`).
