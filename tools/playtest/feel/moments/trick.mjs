// Nothing in front of you, and OK pressed: your partner does its trick. Asked again, and walked off in the middle of it.
// `WHO=pidgey` is somebody else at heel. `FROM=up` has it stood above the player, and `down` below; beside them otherwise.
const { WHO = 'charmander', FROM = 'left' } = process.env;
const STARTERS = { charmander: 'Charmander', squirtle: 'Squirtle', bulbasaur: 'Bulbasaur' };
const AWAY = { left: 'ArrowRight', up: 'ArrowDown', down: 'ArrowUp' }[FROM];

export default async ({ deploy, world, press, wait, until, film, sceneIs }) => {
  const starter = STARTERS[WHO];
  await deploy({ raids: 7, missions: 6, level: 20, starter: starter ?? 'Charmander', ...(starter ? {} : { team: [`${WHO}:30`], lead: WHO }) });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  // The middle of the nearest open ground with nothing on it to press at.
  const from = await world(`(() => {
    const open = (x, y) => w.collisionData[y]?.[x] === false && !w.isBlocked({ x, y });
    const { x: hx, y: hy } = w.currentTile;
    const seen = [];
    for (let y = hy - 12; y <= hy + 12; y += 1) for (let x = hx - 14; x <= hx + 14; x += 1) {
      let clear = true;
      for (let dy = -2; clear && dy <= 2; dy += 1) for (let dx = -2; clear && dx <= 2; dx += 1) clear = open(x + dx, y + dy);
      if (clear) seen.push({ x, y, far: Math.abs(x - hx) + Math.abs(y - hy) });
    }
    const [best] = seen.sort((a, b) => a.far - b.far);
    if (!best) return null;
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: best.x, y: best.y }, facing: 'right' } });
    return best;
  })()`);
  if (!from) throw new Error('trick: nowhere to stand');
  await until(sceneIs('world'), 'the raid again');
  await wait(900);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 200);
  if ((await world('w.partner?.species')) !== WHO) throw new Error(`trick: ${await world('w.partner?.species')} is at heel`);
  // Two steps, so that it is behind them, and a moment for the last of it to land.
  await press(AWAY, 300);
  await press(AWAY, 700);
  const stood = await world('({ ...w.currentTile })');
  await film(3600, { 300: 'Space', 2300: 'Space', 2840: `+${AWAY}`, 3140: `-${AWAY}` });
  const now = await world('({ ...w.currentTile })');
  if (now.x === stood.x && now.y === stood.y) throw new Error('trick: held up');
  if (await world('w.dialogBox.visible')) throw new Error('trick: something was said');
};
