// The battle menu's HEAL, on a CHARMANDER that came into the fight already hurt.
export default async ({ deploy, fight, battle, world, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  console.log(await world('(() => { const mine = w.party.pokemon[0]; mine.currentHp = 8; return `${mine.name} ${mine.currentHp}/${mine.maxHp}`; })()'));
  await fight({ speciesId: 'pidgey', level: 6 }, 0.5);
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown']) await press(key);
  console.log(await battle('`${b.state.player.currentHp}/${b.state.player.pokemon.maxHp}`'));
  await film(2400, { 120: 'Space', 900: 'Space' });
  console.log(await battle('`${b.state.player.currentHp}/${b.state.player.pokemon.maxHp}`'));
};
