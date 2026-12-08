// The game's own report for a first raid like the one played today -
// CHARMANDER the partner in its own place, a PIDGEY caught, JOY's MEDICINE BAG
// and ₽32 home, 2 Poké Balls at risk, 3 Potions in THE LOCKER, the Raid Pack.
import { writeFileSync } from 'node:fs';
import { CHARMANDER, PIDGEY, Pokemon } from '../../../../src/game/pokemon';
import { RunManager } from '../../../../src/game/run/RunManager';
import { buildExtractionReport } from '../../../../src/game/run/extractionReport';

const partner = new Pokemon(CHARMANDER, 5);
partner.currentHp = 7;
const caught = new Pokemon(PIDGEY, 2);
caught.currentHp = 7;
const manager = new RunManager();
const secure = { partner, items: [{ itemId: 'potion', quantity: 3 }] };
manager.startRun(
  { party: [partner], items: [{ itemId: 'poke-ball', quantity: 3 }, { itemId: 'potion', quantity: 3 }], packItemId: 'raid-pack' },
  { mapId: 'greystone-vale', durationMs: 300_000, secureGrid: { width: 4, height: 2 } },
  secure,
);
manager.tick(34_000);
manager.registerCaughtPokemon(caught);
manager.registerFoundItem('medicine-bag', 1);
manager.registerFoundItem('money', 32);
manager.resolveEscape();
const report = buildExtractionReport({
  outcome: 'ESCAPED',
  snapshot: manager.snapshot(),
  durationMs: 300_000,
  exitLabel: 'WESTWARD ROAD',
  banked: { pokemon: [caught], items: [{ itemId: 'medicine-bag', quantity: 1 }, { itemId: 'money', quantity: 32 }] },
  carriedOut: { 'poke-ball': 2, potion: 3, 'medicine-bag': 1, money: 32 },
  saved: true,
  favoursInHand: ['medicine-bag'],
});
writeFileSync(process.argv[2], JSON.stringify(report));
console.log(report.headline, '|', report.summary, '|', report.gambleVerdict);
