// JOY at the cloud's edge with her MEDICINE BAG brought home (`src/game/feel/bagComesHome.ts`): from her first word to
// the cloud going in. OAK walks them to her, unfilmed. `--set=window.__hurry=1` has them pressing OK all through her words.
import { SAVE_KEY } from '../../deploy.mjs';

export default async ({ page, GAME, press, until, sceneIs, film, wait, set }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await until(`${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').sendOut`, 'the partner out of its ball');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.pokemon.push({ id: 'pidgey-1', pokemon: { speciesId: 'pidgey', level: 4, currentHp: 5, xp: 96, moves: ['Tackle'], primaryStatus: null } });
    save.stash.items['medicine-bag'] = 1;
    save.raidProgress.pokedexOwned = [...new Set([...(save.raidProgress.pokedexOwned ?? []), 16])];
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } };
    save.raidProgress.errands = [{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0, told: true }];
    save.raidProgress.cloudEarned = 1;
    delete save.raidProgress.cloudLifted;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { arrival: 'raid', room: 'raid-arena' });
    return 1;
  })()`);
  const now = () => base(`!b.ready ? {} : ({ line: b.dialogBox?.linesLeft?.[0] ?? '', done: b.dialogBox?.isCurrentMessageComplete ?? false })`);
  const hers = ({ line }) => line?.startsWith('JOY') === true;
  let at = 0;
  for (; at < 90_000 && !hers(await now()); at += 60) {
    const { line, done } = await now();
    if (line && done && at % 300 === 0) await press('Space', 0);
    await wait(60);
  }
  if (at >= 90_000) throw new Error(`bagComesHome: never got to JOY: ${JSON.stringify(await now())}`);
  const hurry = set?.includes('__hurry') === true;
  let [read, over, held, highest] = [0, -1, false, 0];
  const stands = await base('b.shoreKeeper?.sprite.y ?? 0');
  for (let ms = 0; ms < 20_000 && (over < 0 || ms < over + 1200); ms += 30) {
    const seen = await now();
    held ||= await base('Boolean(b.handed)');
    highest = Math.max(highest, stands - (await base(`b.shoreKeeper?.sprite.y ?? ${stands}`)));
    if (over < 0 && !hers(seen)) over = ms;
    read = seen.done ? read + 30 : 0;
    const go = over < 0 && (hurry ? ms > 0 && ms % 120 === 0 : read >= 1500);
    if (go) read = 0;
    await film(30, go ? { 0: 'Space' } : {});
  }
  if (over < 0) throw new Error(`bagComesHome: she never finished: ${JSON.stringify(await now())}`);
  console.log(`bagComesHome: her words took ${over}ms${hurry ? ', OK pressed all the way' : ''}; the bag was ${held ? 'held up' : 'nowhere'}, and she got ${highest} pixels off the ground`);
};
