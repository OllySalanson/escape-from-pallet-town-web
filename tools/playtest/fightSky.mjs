// The step from the valley into a fight, for the sky over both: it should be the
// same evening on either side of it (`openedToTheSky` in
// `src/game/scenes/battleBackdrop.ts`; `docs/screens/fight-sky/`).
//
//   TZ=<zone> node tools/playtest/fightSky.mjs <pixels build url> <dir> [--window=WxH | --phone=portrait|small] [--foes=pidgey,shellder,gastly,charmander] [--double] [--film [--who=blue]] [--live] [--seed=4]
//
// The hour is the player's own clock, so it is the page's time zone: `TZ` names
// one. `valley.png` is the raid the moment before, `fight-<foe>.png` the commands
// of a fight there with each of `--foes`, `moves.png` its moves, `double.png` two
// against two. `--film` is a hunter's whole entrance instead (`--who=lorelei` for
// one who is not BLUE), from their look at you to the commands of the fight, a
// picture every 50 ms (`film-00000.png`...).
// `--live` says what drawing the field cost. It says what the raid's hour was and fails if the fight's is another.
import { GAME, sceneIs } from './deploy.mjs';
import { planetArgs, planetRaid } from './planetRaid.mjs';

const { option, flag, raid: options } = planetArgs('fightSky.mjs <pixels build url> <dir> [--window=WxH | --phone=portrait|small] [--foes=a,b] [--double] [--film] [--live]');
const foes = (option('foes') ?? 'pidgey,shellder,gastly,charmander').split(',');
const raid = await planetRaid({ ...options, mission: 3, owned: [16] });
const { page, press, until, wait, world, battle, shoot, readOn } = raid;
const FIGHT = `${GAME}.scene.getScene('battle')`;

/** Reads the fight on to its commands, as a player does. */
const toTheCommands = async () => {
  await until(`${sceneIs('battle')} && Boolean(${FIGHT}.state)`, 'the fight');
  for (let guard = 0; guard < 200 && (await battle('b.mode')) !== 'main'; guard += 1) {
    await press('Space');
    await wait(120);
  }
  await wait(900);
};

/** A hunter comes in sight, has their look at you, reaches you and fights: a picture every 50 ms of it, for somebody who stands still and reads at an ordinary pace. */
const film = async () => {
  // The open road in MILLBROOK, where there is room for the whole look (`feel/moments/hunterEyes.mjs`).
  await world(`(() => { const { returnLocation, ...rest } = b.raidCarriage(); b.scene.start('world', { ...rest, returnLocation: { mapId: b.currentMap.id, position: { x: 88, y: 158 }, facing: 'left' } }); })()`);
  await wait(1200);
  await until(sceneIs('world'), 'the road');
  await world(`(() => {
    const pack = b.hunterPackHere(), hunter = pack.hunters[0];
    pack.hunters.splice(1);
    pack.cameOut = true;
    b.lookedUpMs = -1e6;
    Object.assign(hunter, { rivalId: '${option('who') ?? 'blue'}', mode: 'patrol', position: { x: 81, y: 158 }, facing: 'right', timerMs: 0, from: undefined });
    b.drawHunterPack();
  })()`);
  let commands = 0;
  for (let at = 0; at < 30_000 && commands < 30; at += 50) {
    await shoot(`film-${String(at).padStart(5, '0')}`);
    await wait(50);
    const now = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'), b = ${FIGHT}; return ${sceneIs('battle')} && b.state ? { fight: true, mode: b.mode, box: b.dialog?.visible } : { box: Boolean(w.dialogBox?.visible) }; })()`);
    if (now.mode === 'main') commands += 1;
    else if (now.box && at % 1000 === 0) await press('Space');
  }
  if (!commands) throw new Error('the hunter never got as far as a fight');
  console.log('filmed, from the look to the commands');
};

try {
  await readOn();
  await wait(400);
  await shoot('valley');
  const clock = await world(`b.runSession.plan.conditions.hour`);
  console.log(`the raid's hour: ${clock}`);
  if (flag('live')) await page.evaluate(`{ const b = ${FIGHT}, real = b.drawBackdrop.bind(b); window.fieldCosts = []; b.drawBackdrop = () => { const from = performance.now(); real(); window.fieldCosts.push(+(performance.now() - from).toFixed(1)); }; }`);
  if (flag('film')) await film();
  else await stills(clock);
  if (flag('live')) console.log(`drawing the field took, in ms: ${await page.evaluate('window.fieldCosts.join(", ")')}`);
} finally {
  await raid.close();
}

/** One fight after another in the same place, each at its commands. */
async function stills(clock) {
  await world(`(b.transitionToBattle({ wild: { speciesId: '${foes[0]}', level: 4, shiny: false }, teachingBattle: false }), 0)`);
  await toTheCommands();
  await shoot(`fight-${foes[0]}`);
  const sky = await battle(`(b.fight.wash ? (b.fight.wash.alpha > 0.3 ? 'night' : 'dusk') : 'day')`);
  console.log(`the fight's hour: ${sky}`);
  if (sky !== clock) throw new Error(`the valley is at ${clock} and the fight at ${sky}`);
  await press('Space');
  await wait(400);
  await shoot('moves');
  for (const foe of foes.slice(1)) {
    await battle(`(b.scene.restart({ ...b.scene.settings.data, wild: { speciesId: '${foe}', level: 4, shiny: false } }), 0)`);
    await wait(200);
    await toTheCommands();
    await shoot(`fight-${foe}`);
  }
  if (flag('double')) {
    await page.evaluate(`(() => {
      const b = ${FIGHT}, one = b.state.enemy.pokemon, two = b.party.pokemon[0];
      const like = (of) => Object.assign(Object.create(Object.getPrototypeOf(of)), of);
      const { wild, ...rest } = b.scene.settings.data;
      rest.party.pokemon.push(like(two));
      b.scene.restart({ ...rest, trainer: { id: 'fight-sky', name: 'MISTY', party: [like(one), like(one)], defeatText: 'Hm.', unitCount: 2 } });
    })()`);
    await wait(200);
    await toTheCommands();
    await shoot('double');
  }
}
