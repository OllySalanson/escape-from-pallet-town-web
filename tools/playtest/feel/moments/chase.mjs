// A hunter comes in sight, closes on a player standing still, then the player runs for it.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(600);
  await world('(() => { w.runSession.stepsTaken = 99; w.sendHunterForPlayer(0, true); return 1; })()');
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  // Away from it, down whichever way has the longest clear run.
  const run = await world(`(() => {
    const t = w.currentTile, h = w.hunterPackHere()?.lead(t)?.position ?? t;
    const ways = [['ArrowUp', 0, -1], ['ArrowDown', 0, 1], ['ArrowLeft', -1, 0], ['ArrowRight', 1, 0]].map(([key, dx, dy]) => {
      let clear = 0;
      while (clear < 9 && w.collisionData[t.y + dy * (clear + 1)]?.[t.x + dx * (clear + 1)] === false) clear += 1;
      const towards = Math.sign(h.x - t.x) === dx && dx !== 0 && Math.abs(h.x - t.x) >= Math.abs(h.y - t.y) || Math.sign(h.y - t.y) === dy && dy !== 0 && Math.abs(h.y - t.y) > Math.abs(h.x - t.x);
      return { key, clear: towards ? -1 : clear };
    });
    return ways.sort((a, b) => b.clear - a.clear)[0].key;
  })()`);
  const said = [];
  const note = async () => said.push(await world('w.hunterStepsAway()'));
  await film(6000, { 500: note, 1500: note, 2400: `+${run}`, 2500: note, 3500: note, 4500: note, 5500: note });
  await film(30, { 0: `-${run}` });
  console.log(`ran ${run}; steps away at each second:`, said.join(' '));
};
