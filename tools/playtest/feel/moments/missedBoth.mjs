// Both of them miss: the player's METAL CLAW and a wild PIDGEY's TACKLE, on a roll that is just too high for either.
export default async ({ deploy, fight, battle, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 6 }, 0.97);
  await battle(`(() => { const { enemy } = b.state; b.state = { ...b.state, enemy: { ...enemy, moves: enemy.moves.filter((move) => /^TACKLE/i.test(move.base.name)) } }; return 1; })()`);
  await press('Space', 300);
  await press('ArrowRight', 200);
  await press('ArrowDown', 200);
  await film(5000, { 60: 'Space', 1500: 'Space', 2300: 'Space', 3800: 'Space' });
};
