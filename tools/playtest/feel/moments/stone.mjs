// A stone given to somebody out of a bag, until the bag is back.
// `WHERE=home` is the bag in THE HARBOUR and not a raid's, `WHO=pikachu STONE=thunder-stone` is somebody else,
// and `SKIPS=1` is a press part-way through, another when it has changed, and the bag.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { WHERE = 'raid', WHO = 'eevee', STONE = 'fire-stone' } = process.env;
const SKIPS = process.env.SKIPS === '1';

export default async ({ page, GAME, deploy, world, press, wait, until, film, sceneIs }) => {
  const scene = WHERE === 'home' ? 'things' : 'bag';
  if (WHERE === 'home') {
    await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
    await press('Space', 600);
    await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
    await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
    await page.evaluate(`(() => {
      const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
      save.raidProgress.firstContractExtracted = true;
      save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
      Object.assign(save.stash.pokemon[0].pokemon, { speciesId: '${WHO}', level: 16 });
      save.stash.items['${STONE}'] = 1;
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      ${GAME}.scene.getScene('base').scene.start('base');
      return 1;
    })()`);
    await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.savedGame?.stash?.partner?.()?.pokemon?.base?.id === '${WHO}'; })()`, 'the harbour with them in it');
    await wait(1500);
    for (let i = 0; i < 12 && (await page.evaluate(`${GAME}.scene.getScene('base').dialogBox.visible`)); i += 1) await press('Space', 300);
  } else {
    await deploy({ raids: 7, missions: 6, level: 16, starter: 'Charmander', team: [`${WHO}:16`] });
    for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
    await world(`(w.bag.add('${STONE}', 1), true)`);
  }
  await press('KeyB', 400);
  await until(sceneIs(scene), 'the bag');
  await wait(600);
  // The stone, as ENTER on it asks, and then who it is for: the one it would do something to is under the cursor.
  await page.evaluate(`(${GAME}.scene.getScene('${scene}').${WHERE === 'home' ? 'pressThing' : 'pressItem'}('${STONE}'), true)`);
  await until(`!!document.querySelector('[data-target]')`, 'who it is for');
  await wait(900);
  const up = `!!document.querySelector('[data-evolve-moment]')`;
  await film(600, { 300: 'Enter' });
  if (!(await page.evaluate(up))) throw new Error('stone: nobody was given it');
  await film(SKIPS ? 3600 : 6000, SKIPS ? { 900: 'Enter', 2700: 'Enter' } : {});
  if (!SKIPS) await film(900, { 0: 'Enter' });
  if (await page.evaluate(up)) throw new Error('stone: it is still up');
};
