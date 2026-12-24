// MEOWTH goes by with the key to the player's own house as the POLICEMAN says it was robbed
// (`src/game/feel/meowthHasYourKey.ts`): from his first word to MISSION 3's ribbon. Home with JOY's bag, OAK
// walks them to her and on to him, unfilmed. `--set=window.__hurry=1` has them pressing OK all through his words.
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
  const now = () =>
    base(`!b.ready ? {} : ({
      line: b.dialogBox?.linesLeft?.[0] ?? '', done: b.dialogBox?.isCurrentMessageComplete ?? false, room: b.place?.room?.room.id ?? 'the yard',
      home: b.savedGame.raidProgress.errands?.some(({ id, status }) => id === 'medicine-bag' && status === 'completed') ?? false,
    })`);
  const his = ({ line }) => line?.startsWith('POLICEMAN') === true;
  let at = 0;
  for (; at < 150_000 && !his(await now()); at += 100) {
    const { line, done, room, home } = await now();
    if (line) {
      if (done && at % 300 === 0) await press('Space', 0);
    } else if (room === 'pokemon-centre' && at % 200 === 0) {
      // Up to her counter with it, and out again over the mat.
      await press(home ? 'ArrowDown' : 'ArrowUp', 0);
    }
    await wait(100);
  }
  if (at >= 150_000) throw new Error(`meowthHasYourKey: never got to the POLICEMAN: ${JSON.stringify(await now())}`);
  const hurry = set?.includes('__hurry') === true;
  let [read, over, met] = [0, -1, false];
  for (let ms = 0; ms < 30_000 && (over < 0 || ms < over + 1500); ms += 60) {
    const seen = await now();
    met ||= await base('Boolean(b.meowth)');
    if (over < 0 && !his(seen)) over = ms;
    read = seen.done ? read + 60 : 0;
    const go = over < 0 && (hurry ? ms % 120 === 0 : read >= 1500);
    if (go) read = 0;
    await film(60, go ? { 0: 'Space' } : {});
  }
  if (over < 0) throw new Error(`meowthHasYourKey: he never finished: ${JSON.stringify(await now())}`);
  console.log(`meowthHasYourKey: his words took ${over}ms${hurry ? ', OK pressed all the way' : ''}; MEOWTH ${met ? 'went by' : 'was not there'}`);
};
