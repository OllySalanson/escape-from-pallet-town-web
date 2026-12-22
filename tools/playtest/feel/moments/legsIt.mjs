// RUN is pressed. `HOW=away` gets away, `HOW=stays` cannot, `HOW=hunter` flees one; `WHO=Snorlax` is who runs, `SKIPS=1` presses straight through it.
const { HOW = 'away', WHO = 'Charmander', SKIPS } = process.env;

export default async ({ sceneIs, until, press, wait, deploy, world, battle, holdRolls, film }) => {
  await deploy({ raids: 7, missions: 6, level: 14, starter: 'Charmander', ...(WHO === 'Charmander' ? {} : { team: [`${WHO.toLowerCase()}:14`], lead: WHO }) });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const against = HOW === 'hunter' ? '{ trainer: w.hunterFight(w.hunterRival()), hunterBattle: true }' : "{ wild: { shiny: false, speciesId: 'rattata', level: 6 }, teachingBattle: false }";
  await world(`(() => { w.transitionToBattle(${against}); return 1; })()`);
  await until(sceneIs('battle'), 'the fight');
  for (let guard = 0; guard < 60 && (await battle('b.mode')) !== 'main'; guard += 1) await press('Space', 400);
  await wait(1200);
  if (HOW !== 'hunter') {
    // As quick as it needs to be, or far too slow.
    await battle(`(() => { b.wildEscapeAttempts = 0; const { pokemon } = b.state.enemy; Object.defineProperty(pokemon, 'stats', { configurable: true, value: { ...pokemon.stats, speed: ${HOW === 'stays' ? 900 : 1} } }); return 1; })()`);
    await holdRolls(HOW === 'stays' ? 0.99 : 0.5);
  }
  await battle('(() => { b.selectedCommand = b.mainActions().findIndex((action) => action.type === "choose-run"); b.showCommands(); return 1; })()');
  await wait(300);
  await film(SKIPS ? 1500 : HOW === 'stays' ? 3600 : 2700, SKIPS ? { 150: 'Space', 330: 'Space', 420: 'Space' } : HOW === 'stays' ? { 150: 'Space', 1800: 'Space', 2600: 'Space' } : { 150: 'Space', 1800: 'Space' });
  console.log(HOW, WHO);
};
