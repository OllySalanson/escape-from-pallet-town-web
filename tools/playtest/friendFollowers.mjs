// Two friends in one raid room each see the other's Pokemon following them
// (the captain, 1 Dec 2026: "I can't see the other players' Pokemon following
// them around"). OLLY and AMY are two tabs on the local stand-in
// (`friendTabs.mjs`); AMY walks off a few tiles, each tab is read and
// photographed, then AMY's whole party faints where she stands and OLLY should
// see her walk on alone.
//
//   node tools/playtest/friendFollowers.mjs <test-mode build url> <dir>
//
// Every fault is said and the run plays on, so one run of an old build
// photographs every check; the exit code is 1 if there was one.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { WORLD, twoInARoom } from './friendTabs.mjs';

const [url, out] = process.argv.slice(2);
if (!url || !out) {
  console.error('usage: node tools/playtest/friendFollowers.mjs <test-mode build url> <dir>');
  process.exit(2);
}
mkdirSync(out, { recursive: true });

/** Who follows this player, and each friend as drawn with whoever follows them. */
const look = `(() => { const w = ${WORLD}; const me = w.followerNow();
  return { tile: w.currentTile, mine: me ? me.species : null,
    friends: w.friendFiguresShown.map((f) => ({ name: f.name, tile: f.tile, partner: f.partner ?? null })) }; })()`;

let faults = 0;
const fault = (line) => {
  faults += 1;
  console.log(`FAULT ${line}`);
};
/** Whether `name`, as `seen` from one tab, is followed by `species` and drawn - or by nobody, when it is null. */
const followed = (seen, name, species) => {
  const friend = seen.friends.find((f) => f.name === name);
  if (!friend) return false;
  return species === null ? friend.partner === null : friend.partner?.species === species && friend.partner?.drawn === true;
};

/**
 * Reads a tab until it shows `name` followed as expected and photographs it,
 * reading again after the shot so the picture is of what was read. A loaded
 * machine pauses the browser ten seconds at a time and the local stand-in
 * forgets a tab silent for four (`raidRoom/raidWire.ts`), so a friend can be
 * gone for a moment between a read and a shot; past the deadline the last read
 * is the answer, and a fault if it is not the one expected.
 */
async function photograph(tab, who, name, species, file) {
  const deadline = Date.now() + (Number(process.env.EPTW_WAIT_MS) || 15_000);
  for (;;) {
    const seen = await tab.evaluate(look);
    if (followed(seen, name, species) || Date.now() > deadline) {
      await tab.screenshot(file);
      const after = await tab.evaluate(look);
      if (followed(after, name, species)) {
        console.log(who, JSON.stringify(after));
        return after;
      }
      if (Date.now() > deadline) {
        fault(`${who} does not see ${name} ${species ? `followed by ${species}` : 'walking alone'}: ${JSON.stringify(after)}`);
        return after;
      }
    }
    await sleep(500);
  }
}

const browser = await launchBrowser({ window: { width: 800, height: 512 } });
try {
  const { olly, amy, bring, press } = await twoInARoom(browser, url, out);
  // AMY walks a few tiles off, so the two are not one figure on one tile.
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight']) await press(amy, key);
  await sleep(1500);
  const species = (await amy.evaluate(look)).mine;
  await photograph(amy, 'AMY', 'OLLY', species, `${out}/amy-sees-olly.png`);
  await bring(olly);
  await sleep(1500);
  await photograph(olly, 'OLLY', 'AMY', species, `${out}/olly-sees-amy.png`);

  // AMY's whole party faints where she stands: nobody walks at her heel.
  await bring(amy);
  await amy.evaluate(`${WORLD}.party.pokemon.forEach((pokemon) => { pokemon.currentHp = 0; })`);
  await press(amy, 'ArrowLeft');
  await sleep(800);
  await bring(olly);
  await sleep(1500);
  await photograph(olly, 'OLLY after AMY fainted', 'AMY', null, `${out}/olly-sees-amy-fainted.png`);
} finally {
  await browser.close();
}
console.log(faults === 0 ? 'friendFollowers: every check held' : `friendFollowers: ${faults} fault(s)`);
process.exit(faults === 0 ? 0 : 1);
