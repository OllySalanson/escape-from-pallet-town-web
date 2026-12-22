// A line cast into THE HARBOUR, what takes it held up, and let go again.
// `FACE=up|down|left|right` is the way the water is, `DEEP=1` is out where the good ones bite, `SLOT=0.95` is the
// rarest of them, `HAD=1` is a kind the ANGLER's book has already, and `BITES=0` is nothing at all.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { FACE = 'down' } = process.env;
const BITES = process.env.BITES !== '0';
const SLOT = Number(process.env.SLOT ?? 0);

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    save.raidProgress.harbourCatches = ${process.env.HAD === '1' ? '[98, 116, 129]' : '[]'};
    save.stash.items['old-rod'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base');
    return 1;
  })()`);
  const ready = `(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.place.room && (b.savedGame?.stash?.itemCount?.('old-rod') ?? 0) > 0; })()`;
  await until(ready, 'the harbour with a rod in it');
  const bank = await base(`(() => {
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }['${FACE}'];
    const water = (x, y) => b.fishable?.[y]?.[x] === true;
    const free = (x, y) => y >= 0 && x >= 0 && !water(x, y) && !b.isBlocked({ x, y });
    const here = b.currentTile;
    let best = null;
    for (let y = 1; y < b.fishable.length - 1; y += 1) for (let x = 1; x < b.fishable[0].length - 1; x += 1) {
      if (!free(x, y) || !free(x - dx, y - dy) || ![1, 2, 3].every((far) => water(x + dx * far, y + dy * far))) continue;
      if (${process.env.DEEP === '1'} !== (y + dy >= 48)) continue;
      const away = Math.abs(x - here.x) + Math.abs(y - here.y);
      if (!best || away < best.away) best = { x, y, away };
    }
    return best;
  })()`);
  if (!bank) throw new Error('reeled: no such water in the harbour');
  console.log(`from ${bank.x},${bank.y}`);
  await base(`(b.scene.start('base', { at: { x: ${bank.x}, y: ${bank.y} } }), 1)`);
  await until(ready, 'the water');
  await wait(1500);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  await film(120, { 0: `Arrow${FACE[0].toUpperCase()}${FACE.slice(1)}` });
  // The same cast and the same thing on the end of it every time, and chance back as it was after each.
  await base(`(() => {
    const given = (name, draws) => {
      const real = b[name].bind(b);
      b[name] = (...args) => {
        const chance = Math.random, left = [...draws];
        Math.random = () => (left.length > 0 ? left.shift() : chance());
        try { return real(...args); } finally { Math.random = chance; }
      };
    };
    given('castInto', [0, ${BITES ? 0.1 : 0.9}]);
    given('advanceFishing', [${SLOT}, 0.5]);
    return true;
  })()`);
  const facing = await base(`b.facing === '${FACE}' && b.currentTile.x === ${bank.x} && b.currentTile.y === ${bank.y}`);
  if (!facing) throw new Error('reeled: not facing the water');
  // Cast, answered, "on the hook" read, what it is read, and the book's line, if it has one.
  await film(BITES ? 5000 : 4600, { 300: 'Space', ...(BITES ? { 4600: 'Space', 4630: 'Space' } : {}) });
  if (!BITES) return;
  for (let at = 0; at < 9000 && (await base('b.dialogBox.visible')); at += 30) {
    const read = at % 1800 === 1770 && (await base('b.dialogBox.isCurrentMessageComplete'));
    await film(30, read ? { 0: 'Space' } : {});
  }
  if (await base('b.dialogBox.visible')) throw new Error('reeled: its lines are still up');
  await film(1500);
};
