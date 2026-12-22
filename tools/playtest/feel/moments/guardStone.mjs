// The stone a wild Pokemon stood guard over, searched for and taken: THE APPLE CART, its DODUO beaten.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 7, missions: 7, level: 14, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  // Beaten as `BattleScene` writes it down, and the world built again beside the cart, as it is after a fight.
  console.log(await world(`(() => {
    const guard = w.currentMap.entities.find((each) => each.guards?.name === 'Apple Cart');
    const cart = w.currentMap.pois.find((poi) => poi.id === guard.guards.poiId);
    (w.runSession.pokemonMet ??= []).push(guard.id);
    const [dx, dy, facing] = [[0, 1, 'up'], [1, 0, 'left'], [-1, 0, 'right'], [0, -1, 'down']].find(([x, y]) => w.collisionData[cart.position.y + y]?.[cart.position.x + x] === false);
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: cart.position.x + dx, y: cart.position.y + dy }, facing } });
    return cart.label + ' from the ' + facing;
  })()`));
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  const rows = () => world(`w.search ? w.search.pieces.map(({ itemId, find }) => itemId + (find ? ' (' + find + ')' : '')).join(', ') : 'no search'`);
  let inside = '';
  await film(5200, {
    300: 'Space',
    600: async () => {
      inside = await rows();
    },
    3000: async () => {
      const row = inside.split(', ').findIndex((each) => each.startsWith('leaf-stone'));
      await press(`Digit${row + 1}`, 0);
    },
  });
  console.log(`inside: ${inside}`);
  console.log(`taken: ${await world(`w.bag.count('leaf-stone')`)}, on air: ${await world('w.runSession.onAir === true')}`);
};
