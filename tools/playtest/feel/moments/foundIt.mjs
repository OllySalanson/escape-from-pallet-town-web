// What the mission sent you for, walked onto where it lies: JOY's bag, in a first raid.
// `HOME_ALREADY=8` is a save with that many missions home already, so the ninth one's thing,
// `WALKS_ON=1` goes back the way they came with it, and `READS_FOR=5600` is when its line is read on past.
const HOME = Number(process.env.HOME_ALREADY ?? 0);
const WALKS_ON = process.env.WALKS_ON === '1';
const READ_AT = Number(process.env.READS_FOR ?? 2700);
const BACK = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };

export default async ({ page, deploy, world, press, wait, until, film, sceneIs }) => {
  // One raid for both sides of the picture: the bag lies in the same place in each.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'crypto.getRandomValues = (into) => into.fill(7);' });
  await deploy(HOME === 0 ? { raids: 1, missions: 0, level: 9, starter: 'Charmander' } : { raids: HOME + 2, missions: HOME, level: 9 + HOME, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  const went = await world(`(() => {
    const bag = Object.values(w.runSession.plan.loot).flat().find(({ id }) => id.startsWith('errand-'));
    if (!bag) return null;
    const ways = [['up', 0, 1, 'ArrowUp'], ['left', 1, 0, 'ArrowLeft'], ['right', -1, 0, 'ArrowRight'], ['down', 0, -1, 'ArrowDown']];
    const free = ({ x, y }) => w.collisionData[y]?.[x] === false;
    const way = ways.find(([, x, y]) => free({ x: bag.position.x + x, y: bag.position.y + y }) && free({ x: bag.position.x + x * 2, y: bag.position.y + y * 2 })) ?? ways.find(([, x, y]) => free({ x: bag.position.x + x, y: bag.position.y + y }));
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: bag.position.x + way[1] * 2, y: bag.position.y + way[2] * 2 }, facing: way[0] } });
    return { key: way[3], id: bag.id };
  })()`);
  if (!went) throw new Error('foundIt: nothing of a mission lies on this raid');
  await until(sceneIs('world'), 'the raid again');
  await wait(600);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 200);
  await film(READ_AT + 900, { 150: `+${went.key}`, 1050: `-${went.key}`, [READ_AT]: 'Space' });
  if (!(await world(`w.collectedLootIds.has('${went.id}')`))) throw new Error('foundIt: walked past it');
  if (!WALKS_ON) return;
  await film(900);
  for (let i = 0; i < 6 && (await world('w.dialogBox.visible')); i += 1) await film(300, { 0: 'Space' });
  await film(1500, { 60: `+${BACK[went.key]}`, 1350: `-${BACK[went.key]}` });
};
