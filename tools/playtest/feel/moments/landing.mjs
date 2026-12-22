// Down out of the cloud on to a raid's first tile, with nothing pressed. `LASTS=5000` stands there and looks round.
const { LASTS = '1500' } = process.env;
export default async ({ page, deploy, world, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await world(`(() => { const { returnLocation, ...rest } = w.raidCarriage(); w.scene.start('world', { ...rest, droppedIn: true }); return 1; })()`);
  // The raid this one was put up over has its tune on still: a real fall has the wind to itself.
  await page.evaluate('window.__audio?.stopTheme()');
  await film(Number(LASTS));
};
