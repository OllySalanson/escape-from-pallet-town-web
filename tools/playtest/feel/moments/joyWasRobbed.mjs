// JOY, found by the player's PIDGEY, gives away her last POTION and says what was taken from her
// (`src/game/feel/joyWasRobbed.ts`): from a beat before her second box to MISSION 2's ribbon. Every
// box is looked at for as long as somebody reads it. `--set=window.__hurry=1` has them pressing OK
// all the way through instead, and fails if anything of it is still there once she has asked.
import { SAVE_KEY } from '../../deploy.mjs';

export default async ({ page, GAME, press, until, sceneIs, film, wait, set }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  // Home from the first raid with a PIDGEY, and the partner knocked about for it. Written and gone home on in
  // one go, for the hall that is up writes the game down again as it hands the partner over.
  await until(`${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').sendOut`, 'the partner out of its ball');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.pokemon[0].pokemon.currentHp = 9;
    save.stash.pokemon.push({ id: 'pidgey-1', pokemon: { speciesId: 'pidgey', level: 4, currentHp: 5, xp: 96, moves: ['Tackle'], primaryStatus: null } });
    save.raidProgress.pokedexOwned = [...new Set([...(save.raidProgress.pokedexOwned ?? []), 16])];
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { arrival: 'raid', room: 'raid-arena' });
    return 1;
  })()`);
  // Whatever else the hall has to say first is read past; hers is not.
  const there = `(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.dialogBox?.linesLeft?.[0]?.startsWith('JOY') === true; })()`;
  let heard;
  for (let at = 0; !(await page.evaluate(there)); at += 100) {
    if (at > 40_000) {
      const why = await base(`({ room: b.place?.room?.room.id, said: b.dialogBox?.linesLeft, beat: b.pidgeyBeat, out: Boolean(b.pidgeyOut), due: b.somebodyIsDue, crowd: b.crowdLookMs, closeUp: Boolean(b.closeUp), walkers: b.walkers?.length, choosing: Boolean(b.choosing), visit: Boolean(b.visit), arena: Boolean(b.arena), team: b.savedGame.stash.listPokemon().map(({ id }) => id), owned: b.savedGame.raidProgress.pokedexOwned, errands: b.savedGame.raidProgress.errands, cloud: b.savedGame.raidProgress.cloudEarned })`);
      throw new Error(`joyWasRobbed: never saw JOY: ${JSON.stringify(why)}`);
    }
    const now = await base('b.ready ? b.dialogBox?.linesLeft?.[0] : undefined');
    if (now && now !== heard) console.log(`before JOY: ${(heard = now)}`);
    if (at % 600 === 0 && (await base('b.ready && b.dialogBox?.visible && b.dialogBox.isCurrentMessageComplete'))) await press('Space', 0);
    await wait(100);
  }
  const said = () => base('({ up: b.dialogBox.visible, done: b.dialogBox.isCurrentMessageComplete, left: b.dialogBox.linesLeft?.length ?? 0 })');
  const hurry = set?.includes('__hurry') === true;
  if (!hurry) {
    while (!(await said()).done) await wait(60);
    await film(300);
  }
  // How long each box is up for once it is all there: what she gave, what they did, where they went.
  let [read, over] = [0, -1];
  const forMs = 1500;
  for (let at = 0; at < 30_000 && (over < 0 || at < over + 1800); at += 60) {
    const now = await said();
    if (over < 0 && !now.up) over = at;
    read = now.up && now.done ? read + 60 : 0;
    const go = now.up && (hurry ? at % 120 === 0 : read >= forMs);
    if (go) read = 0;
    await film(60, go ? { 0: 'Space' } : {});
  }
  if (over < 0) throw new Error(`joyWasRobbed: she never finished: ${JSON.stringify(await said())}`);
  console.log(`joyWasRobbed: her words took ${over}ms${hurry ? ', OK pressed all the way' : ''}`);
  if (await base('Boolean(b.joyTells || b.handed)')) throw new Error('joyWasRobbed: something of it is still there');
  if (!(await base(`b.savedGame.raidProgress.errands.some(({ id, told }) => id === 'medicine-bag' && told)`))) throw new Error('joyWasRobbed: she never asked');
};
