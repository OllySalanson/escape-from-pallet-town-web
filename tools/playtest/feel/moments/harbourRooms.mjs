import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

// Every small room of a harbour with its keepers home, stood in on its mat for a second each: how big it is drawn on this window.
const ROOMS = ['pokemon-centre', 'boutique', 'prize-window', 'chart-room', 'bolthole', 'bolthole-upstairs', 'oaks-lab', 'game-corner'];

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    return 1;
  })()`);
  for (const room of ROOMS) {
    await page.evaluate(`(() => { ${GAME}.scene.getScene('base').scene.start('base', { room: '${room}' }); return 1; })()`);
    await wait(1500);
    console.log(room, await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return JSON.stringify({ room: b.place.room?.id ?? null, zoom: b.cameras.main.zoom, tile: b.currentTile, box: b.dialogBox.visible }); })()`));
    await film(990, { 60: '+KeyL', 900: '-KeyL' });
  }
};
