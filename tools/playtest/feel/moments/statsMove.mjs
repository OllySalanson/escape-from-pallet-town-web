// A stat lowered on each side, for real, then one raised by two: GROWL, their TAIL WHIP, and SWORDS DANCE told to the fight as its own line is.
export default async ({ deploy, fight, battle, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'rattata', level: 7 }, 0.5);
  await battle(`(() => { const { enemy } = b.state; b.state = { ...b.state, enemy: { ...enemy, moves: enemy.moves.filter((move) => /TAIL WHIP/i.test(move.base.name)) } }; return 1; })()`);
  await press('Space', 300);
  await press('ArrowRight', 200);
  await film(4200, { 60: 'Space', 900: 'Space', 2000: 'Space', 2700: 'Space' });
  await battle(`(() => {
    b.mode = 'events';
    b.commandContainer.setVisible(false);
    b.showCombatEvents([{ type: 'stat-stage-changed', user: 'player', name: 'CHARMANDER', stat: 'attack', stages: 2 }]);
    return 1;
  })()`);
  await film(1800);
};
