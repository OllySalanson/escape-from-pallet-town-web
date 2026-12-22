// Discs read out of a bag, one after another, and what each move does to you.
// `READS=hm04-strength:machoke,...` is who reads what, up to five in a raid beside the starter, who is a CHARMANDER.
// `WHERE=home` is the bag in THE HARBOUR and not a raid's, with the first of them, and `SKIPS=1` is a key part-way through.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { WHERE = 'raid', READS = 'hm04-strength:machoke' } = process.env;
const SKIPS = process.env.SKIPS === '1';
const reads = READS.split(',').map((each) => each.split(':'));

export default async ({ page, GAME, deploy, world, press, wait, until, film, sceneIs }) => {
  const isHome = WHERE === 'home';
  const scene = isHome ? 'things' : 'bag';
  if (isHome) {
    const [disc, who] = reads[0];
    await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
    await press('Space', 600);
    await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
    await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
    await page.evaluate(`(() => {
      const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
      save.raidProgress.firstContractExtracted = true;
      save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
      Object.assign(save.stash.pokemon[0].pokemon, { speciesId: '${who}', level: 5 });
      save.stash.items['${disc}'] = 1;
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      ${GAME}.scene.getScene('base').scene.start('base');
      return 1;
    })()`);
    await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.savedGame?.stash?.partner?.()?.pokemon?.base?.id === '${who}'; })()`, 'the harbour with them in it');
    await wait(1500);
    for (let i = 0; i < 12 && (await page.evaluate(`${GAME}.scene.getScene('base').dialogBox.visible`)); i += 1) await press('Space', 300);
  } else {
    await deploy({ raids: 7, missions: 6, level: 5, starter: 'Charmander', team: reads.filter(([, who]) => who !== 'charmander').map(([, who]) => `${who}:5`) });
    for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  }
  for (const [disc, who] of isHome ? reads.slice(0, 1) : reads) {
    if (!isHome) await world(`(w.bag.add('${disc}', 1), true)`);
    await press('KeyB', 400);
    await until(sceneIs(scene), 'the bag');
    await wait(600);
    await page.evaluate(`(${GAME}.scene.getScene('${scene}').${isHome ? 'pressThing' : 'pressItem'}('${disc}'), true)`);
    await until(`!!document.querySelector('[data-pupil]')`, 'who learns it');
    const card = `[...document.querySelectorAll('[data-pupil]')].find((each) => each.innerText.toUpperCase().includes('${who.toUpperCase()}'))`;
    await page.evaluate(`(${card}.click(), true)`);
    await wait(700);
    await film(150);
    await page.evaluate(`(document.querySelector('[data-teach]').click(), true)`);
    const up = `!!document.querySelector('.teach-moment-words, .tried-on-you-words')`;
    if (!(await page.evaluate(up))) throw new Error(`taught: ${who} was not taught ${disc}`);
    await film(SKIPS ? 1350 : 2550, SKIPS ? { 1050: 'Enter' } : {});
    if (await page.evaluate(up)) throw new Error('taught: it is still up');
    await press('Escape', 500);
    await until(isHome ? sceneIs('base') : sceneIs('world'), 'the bag shut');
    await wait(300);
  }
};
