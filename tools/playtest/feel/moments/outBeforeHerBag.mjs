import { headsOut } from './outTooSoon.mjs';

// The same turned back a mission later: the PIDGEY home, JOY run in and her bag asked
// for, and the player off out of the great doors to find a friend (two friends on
// their first night, 23 Dec 2026).
export default headsOut(
  {
    pokedexOwned: [16],
    raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } },
    errands: [{ id: 'medicine-bag', status: 'started', found: 0, lossesHeard: 0, told: true }],
  },
  "JOY's MEDICINE BAG",
);
