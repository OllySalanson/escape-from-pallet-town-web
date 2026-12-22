// Down out of the cloud on to a raid's first tile, with nothing pressed.
export default async ({ deploy, world, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await world(`(() => { const { returnLocation, ...rest } = w.raidCarriage(); w.scene.start('world', { ...rest, droppedIn: true }); return 1; })()`);
  await film(1500);
};
