import { lostWithAPidgey } from '../lostWithAPidgey.mjs';

// Lost on the way home from MISSION 1, somebody is shown the way by the PIDGEY they
// have just caught (the judge of the first ten minutes, 22 Dec 2026: a wanderer went
// about MILLBROOK for eight minutes and nothing ever called them). Films the last of
// the wandering, the PIDGEY coming out, and the walk after it, and fails unless they
// are at the bike in half a minute.
export default async (game) => {
  const { goes, upAndDown, arrowTo } = await lostWithAPidgey(game);
  await goes(17_500, upAndDown, { filmed: false });
  await goes(5_000, upAndDown, { done: ({ does }) => does !== null });
  // They watch it go, and then they are after it.
  await goes(2_600, () => null);
  let perch = null;
  const now = await goes(
    26_000,
    ({ does, bird }) => {
      if (does === 'sits') perch = bird;
      return perch && arrowTo(perch, 1);
    },
    { done: ({ does, left }) => does === null || left <= 1 },
  );
  await goes(900, () => null);
  const there = now.left >= 0 && now.left <= 4;
  console.log(there ? `PASS: ${now.left} steps from the bike` : `FAIL: still ${now.left} from the bike`);
  if (!there) process.exitCode = 1;
};
