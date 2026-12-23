import { lostWithAPidgey } from '../lostWithAPidgey.mjs';

// Somebody having a look round, who takes no notice of the PIDGEY that would show them
// the way home: it calls, comes back for them, and gets in its ball and leaves them be.
// Films it from coming out to going in, and fails if it is out for longer than half a
// minute, or out again in the half minute after.
export default async (game) => {
  const { goes, upAndDown } = await lostWithAPidgey(game);
  await goes(19_000, upAndDown, { filmed: false });
  await goes(5_000, upAndDown, { done: ({ does }) => does !== null });
  const left = await goes(30_000, upAndDown, { done: ({ does }) => does === null });
  await goes(600, upAndDown);
  const quiet = await goes(30_000, upAndDown, { filmed: false, done: ({ does }) => does !== null });
  const ok = left.does === null && quiet.does === null;
  console.log(ok ? 'PASS: it gave up, and left them to it' : `FAIL: ${left.does ? 'still out' : 'out again too soon'}`);
  if (!ok) process.exitCode = 1;
};
