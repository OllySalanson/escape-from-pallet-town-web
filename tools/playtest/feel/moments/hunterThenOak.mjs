// The hunters come out on to their patches, none of them near: the screen's edge goes red
// three times, and Oak has news of it. Each is a big thing, and the film is of which is first.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(1500);
  await film(5400, { 600: () => world(`(() => { const s = w.runSession; s.plan = { ...s.plan, hunter: { ...s.plan.hunter, spawnDelayMs: 0 } }; s.stepsTaken = 99; return 1; })()`) });
  console.log(await world('JSON.stringify({ out: w.hunterPackHere()?.cameOut, oak: w.runSession.oak ?? null })'));
};
