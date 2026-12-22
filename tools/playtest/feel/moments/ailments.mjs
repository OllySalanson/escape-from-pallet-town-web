// Everything that can be wrong with a Pokemon, one after another on a wild PIDGEY and on the player's own: the line
// that says so, then the small sign it gives while the player chooses. Told to the fight as its own lines are.
const EVERY = ['poison', 'burn', 'sleep', 'paralysis', 'freeze', 'confusion'];

export default async ({ deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 12 }, 0.5);
  for (const [index, status] of EVERY.entries()) {
    const user = index % 2 ? 'player' : 'enemy';
    await battle(`(() => {
      const unit = b.state.${user};
      const ill = { ...unit, primaryStatus: '${status}' === 'confusion' ? null : '${status}', confusionTurns: '${status}' === 'confusion' ? 3 : 0 };
      b.state = { ...b.state, ${user}: ill };
      b.mode = 'events';
      b.commandContainer.setVisible(false);
      b.showCombatEvents([{ type: 'status-applied', user: '${user}', name: unit.pokemon.name ?? unit.pokemon.base.name, status: '${status}' }]);
      return 1;
    })()`);
    await film(3600, { 1300: 'Space' });
    await battle(`(() => { b.state = { ...b.state, ${user}: { ...b.state.${user}, primaryStatus: null, confusionTurns: 0 } }; b.refreshStatusLabels(); return 1; })()`);
  }
};
