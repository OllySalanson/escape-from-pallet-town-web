// Lying down in the player's own bed, upstairs in THE BOLTHOLE, and what they dream (`src/game/feel/bedtime.ts`).
// `WHO=charizard` is who is at their heel, `NEW=1` has been nowhere yet and dreams of the jump, `CUSHION=1` has the
// partner's own bed downstairs and not up here, `LOOK=1` is dressed, and `QUICK=1` reads as fast as it can be pressed.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { WHO = 'charmander', NEW, LOOK, QUICK } = process.env;

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await until(`${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').sendOut`, 'the partner out of its ball');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    if (!${Boolean(NEW)}) {
      save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 5, extracted: 5, wiped: 0 } };
      save.raidProgress.firstContractExtracted = true;
      save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    }
    save.stash.pokemon[0].pokemon.speciesId = '${WHO}';
    ${LOOK ? "save.look = { head: 'cap', top: 'jacket', legs: 'jeans', body: 'boy' };" : ''}
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { room: 'bolthole-upstairs', at: { x: 4, y: 6 }, facing: 'left' });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.place.room?.room.id === 'bolthole-upstairs'; })()`, 'upstairs');
  await wait(900);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  // Up to the side of it, with the partner coming along behind.
  for (let i = 0; i < 12 && !(await base('b.currentTile.x === 2 && !b.targetTile')); i += 1) await press('ArrowLeft', 220);
  await wait(900);
  console.log('bed: stood at', JSON.stringify(await base('({ you: b.currentTile, facing: b.facing, partner: b.partner?.place })')));
  const seen = [];
  await film(300, { 180: 'Space' });
  let up = 0;
  let gone = 0;
  for (let ms = 0; ms < 16_000 && gone < 700; ms += 30) {
    const now = await base('({ box: b.dialogBox.boxText, read: b.dialogBox.isCurrentMessageComplete, abed: Boolean(b.abed), you: b.player.visible, words: b.dialogBox.visible })');
    const said = `${now.box.slice(0, 24)}${now.abed ? ' (in it)' : ''}`;
    if (seen.at(-1)?.said !== said) seen.push({ ms, said });
    // Read, and time to look at it: the dream is left to wake them by itself.
    up = now.read ? up + 30 : 0;
    const isDream = now.box.endsWith('wake up.');
    const reads = QUICK ? now.words && ms % 90 === 0 : up === (isDream ? 1200 : 750);
    await film(30, reads ? { 0: 'Space' } : {});
    if (reads) up = 0;
    if (ms > 1200 && !now.words) gone += 30;
  }
  console.log('bed:', JSON.stringify(seen));
  console.log('bed: after it', JSON.stringify(await base('({ you: b.currentTile, seen: b.player.visible, abed: Boolean(b.abed), partner: b.partner?.place, resting: b.resting })')));
};
