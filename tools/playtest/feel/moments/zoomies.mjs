// The first time the player walks into their own house, and what their partner does about it
// (`src/game/feel/zoomies.ts`): in at the door with the key turned, and up the room holding Up, as anybody does.
// `--set=window.__stands=1` stops on the first step in; `--set=window.__again=1` is the visit after.
import { SAVE_KEY } from '../../deploy.mjs';

export default async ({ page, GAME, press, until, sceneIs, film, set }) => {
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await until(`${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').sendOut`, 'the partner out of its ball');
  const has = (flag) => set?.includes(flag) === true;
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.items['ball-cushion'] = 1;
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } };
    save.raidProgress.errands = ['medicine-bag', 'bolthole-key'].map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0, told: true }));
    save.raidProgress.keysLearned = ${has('__again') ? "['decorate']" : '[]'};
    save.raidProgress.homeLayout = [
      { id: 'dining-table', room: 'bolthole', x: 4, y: 3, facing: 0 },
      { id: 'pot-plant', room: 'bolthole', x: 0, y: 6, facing: 0 },
      { id: 'pot-plant', room: 'bolthole', x: 14, y: 6, facing: 1 },
      { id: 'ball-cushion', room: 'bolthole', x: 3, y: 6, facing: 0 },
    ];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { room: 'bolthole', throughDoor: true });
    return 1;
  })()`);
  await until(`${GAME}.scene.getScene('base').ready && ${GAME}.scene.getScene('base').place.room?.room.id === 'bolthole'`, 'the house');
  const where = async (at) =>
    console.log(`zoomies: ${at}`, JSON.stringify(await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return { you: b.currentTile, partner: b.partner?.place, toGo: b.partner?.wayToBed?.length, words: b.dialogBox?.visible }; })()`)));
  await where('in at the door');
  await film(4800, {
    300: '+ArrowUp',
    [has('__stands') ? 420 : 900]: '-ArrowUp',
    900: () => where('0.9 s'),
    2400: () => where('2.4 s'),
    4500: () => where('4.5 s'),
  });
};
