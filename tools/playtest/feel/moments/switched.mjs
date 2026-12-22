// The player's own called back and another sent out in its place.
export default async ({ deploy, fight, battle, world, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander', team: ['pikachu'] });
  console.log('the party:', await world("w.party.pokemon.map((each) => each.name).join(', ')"));
  await fight({ speciesId: 'pidgey', level: 6 }, 0.5);
  await battle('b.switchPokemon(1)');
  await film(5200, { 1000: 'Space', 2200: 'Space', 3200: 'Space' });
};
