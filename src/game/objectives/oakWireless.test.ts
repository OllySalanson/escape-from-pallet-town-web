import { describe, expect, it } from 'vitest';
import { Pokemon, BULBASAUR } from '../pokemon';
import { RunManager } from '../run';
import { createActiveRunSession } from '../run/RunSession';
import { generateRunPlan, RUN_INSERTIONS, type RunInsertionId, requireInsertion } from '../run/runGeneration';
import { ERRANDS, errandLoot } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import { districtsForMap } from '../world/districts';
import { EXIT_VEHICLES, type ExitVehicle } from '../world/exitVehicles';
import { EVERY_HUNTER } from '../world/hunters';
import { walkingStepsFrom } from '../world/nearestExit';
import { PLACE_LOOKS } from '../world/placeLooks';
import { raidConditions } from '../world/secrets';
import { MISTY_BOSS_ID, valeGyms } from '../world/valeQuarters';
import { getWorldMap } from '../worldMap';
import { CHEST_ITEM_ID, COAST_SHUT_LINE, TREASURE_GOAL } from '../treasure/treasureMap';
import { WIRELESS_LONGEST_SAY, wirelessFits, wirelessLaidOut, wirelessStepsLabel } from '../ui/oakWirelessWords';
import { FIRST_CONTRACT, type RaidContract } from './contracts';
import { objectivesForContract } from './RunObjectives';
import { buildWireless, compassThing, FACED_ID, gymOutOfTheCloud, WIRELESS_NEAR_STEPS, wirelessOpensOn, withFaced, type WirelessContext, type WirelessHunter, type WirelessThing } from './oakWireless';

/**
 * Oak's wireless (`oakWireless.ts`): what can be asked about on a raid, and
 * the one line he says of each - the answer first, in a friend's words, never
 * a name the player has not seen, and never more than the window's two rows.
 */

const VALE = 'greystone-vale';
const HERE = RUN_INSERTIONS[VALE].position;

function raid(insertionId: RunInsertionId, contract?: RaidContract, errands: readonly (typeof ERRANDS)[number][] = []) {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: requireInsertion(insertionId).mapId, durationMs: 300_000 });
  return createActiveRunSession(
    manager,
    {},
    {},
    [],
    [],
    contract ? objectivesForContract(contract) : [],
    generateRunPlan(7, undefined, insertionId, contract, undefined, [], {}, [], [], false, [], errands.map(errandLoot)),
  );
}

const YOU = { remainingMs: 240_000, enraged: false, packEmpty: false, packFull: false, hurt: false } as const;

/** A raid stood at the vale's front door, every walk measured as the crow flies. */
function standing(overrides: Partial<WirelessContext> = {}): WirelessContext {
  const from = overrides.currentPosition ?? HERE;
  return {
    currentMapId: VALE,
    currentPosition: from,
    activatedPoiIds: new Set<string>(),
    stepsTo: (target: GridPosition) => Math.abs(target.x - from.x) + Math.abs(target.y - from.y),
    mast: false,
    you: YOU,
    ...overrides,
  };
}

/** A job of the standing board's kind, with one place to go to, on the vale. */
function job(template: NonNullable<RaidContract['standingTemplate']>, at: GridPosition, extra: Partial<RaidContract> = {}): RaidContract {
  return {
    ...FIRST_CONTRACT,
    id: `standing-1-${VALE}`,
    name: 'The case',
    mapId: VALE,
    standingTemplate: template,
    markers: [{ ...FIRST_CONTRACT.markers[0], position: at }],
    ...extra,
  };
}

/** The keys in order, less what a seed may or may not lay on the map (the glittering grass, an omen). */
const keys = (things: readonly WirelessThing[]): string[] => things.map((each) => each.id).filter((id) => id !== 'glitter' && id !== 'omen');

const thing = (things: readonly WirelessThing[], id: string): WirelessThing => {
  const found = things.find((each) => each.id === id);
  expect(found, `no ${id} among ${things.map((each) => each.id).join(', ')}`).toBeDefined();
  return found!;
};

const hunter = (overrides: Partial<WirelessHunter> = {}): WirelessHunter => ({
  name: 'LORELEI',
  design: 'lorelei',
  possessive: 'Her',
  met: false,
  position: { x: HERE.x, y: HERE.y - 40 },
  distance: 40,
  alertDistance: 8,
  ...overrides,
});

describe("Oak's wireless", () => {
  it('always has the way home and the player on it, the player last', () => {
    const things = buildWireless(raid(VALE), standing());
    expect(keys(things)).toEqual(['home', 'you']);
    expect(things.at(-1)?.id).toBe('you');
    expect(thing(things, 'you')).toMatchObject({ name: 'YOU', figure: 'player' });
    // Nothing to point at: the player has no pin.
    expect(thing(things, 'you').tone).toBeUndefined();
  });

  it("leads with a first raid's wild Pokémon, a few steps off, and says to catch it", () => {
    const things = buildWireless(raid(VALE), standing({ firstCatch: { name: 'Pidgey', position: { x: HERE.x, y: HERE.y - 4 } } }));
    expect(things[0]).toMatchObject({
      id: 'catch',
      name: 'A WILD PIDGEY',
      tone: 'gold',
      bearing: 0,
      steps: 4,
      say: 'Just north of you. Go and catch it!',
    });
  });

  it('says where the job is by what the place looks like, until the place has been walked', () => {
    const at = { x: HERE.x, y: HERE.y + 60 };
    const session = raid(VALE, job('dispatch', at));
    const dark = buildWireless(session, standing({ place: (tile) => (tile.y > HERE.y + 30 ? { look: PLACE_LOOKS.woodland } : { look: PLACE_LOOKS.town }) }));
    expect(thing(dark, 'job')).toMatchObject({ name: 'THE CASE', bearing: 180, steps: 60, say: 'In the woods to the south. Go and get it!' });

    const lit = buildWireless(
      session,
      standing({ place: (tile) => (tile.y > HERE.y + 30 ? { name: 'TANGLEWOOD', look: PLACE_LOOKS.woodland } : { name: 'MILLBROOK', look: PLACE_LOOKS.town }) }),
    );
    expect(thing(lit, 'job').say).toBe('In TANGLEWOOD, to the south. Go and get it!');

    // In the place the player is standing in, the way is the whole answer.
    const same = buildWireless(session, standing({ place: () => ({ name: 'MILLBROOK', look: PLACE_LOOKS.town }) }));
    expect(thing(same, 'job').say).toBe('To the south. Go and get it!');
  });

  it('says what to do at each kind of job', () => {
    const at = { x: HERE.x + 50, y: HERE.y };
    expect(thing(buildWireless(raid(VALE, job('survey', at)), standing()), 'job').say).toBe('To the east. Touch my post!');
    const resupply = job('resupply', at, { markers: [{ ...FIRST_CONTRACT.markers[0], position: at, carriedIn: [{ itemId: 'potion', quantity: 2 }] }] });
    expect(thing(buildWireless(raid(VALE, resupply), standing()), 'job').say).toBe('To the east. Leave 2 POTIONS in my box!');
    const sealed = job('sealed', at, { sealedBehind: { gateLabel: 'THE MOOR GATE', bossName: 'WARDEN HOLT' } });
    expect(thing(buildWireless(raid(VALE, sealed), standing()), 'job').say).toBe('To the east. Go and get it!');
    expect(thing(buildWireless(raid(VALE, sealed), standing({ stepsTo: () => undefined })), 'job').say).toBe(
      'Behind a shut gate. Beat WARDEN HOLT to open it!',
    );
  });

  it('names the way home as its ride, and the one ride that takes the job', () => {
    const exit = { label: 'WESTWARD ROAD', position: { x: HERE.x - 30, y: HERE.y } };
    const free = buildWireless(raid(VALE), standing({ nearestOpenExit: exit }));
    expect(thing(free, 'home')).toMatchObject({ name: 'WAY HOME', tone: 'green', bearing: 270, steps: 30, say: 'A bike, to the west. Ride it home!' });
    expect(thing(free, 'home').say).not.toContain('WESTWARD');

    expect(thing(buildWireless(raid(VALE), standing({ nearestOpenExit: exit, ride: () => 'boat' })), 'home').say).toBe('A boat, to the west. Sail it home!');
    expect(thing(buildWireless(raid(VALE), standing()), 'home').say).toBe('No way home is open yet. Keep looking!');
    // Each ride is pictured as itself, and no ride at all as home.
    const pictured = (vehicle?: ExitVehicle): string | undefined =>
      thing(buildWireless(raid(VALE), vehicle ? standing({ nearestOpenExit: exit, ride: () => vehicle }) : standing()), 'home').icon;
    expect(EXIT_VEHICLES.map(pictured)).toEqual(['ride-boat', 'ride-bike', 'ride-bird', 'ride-minecart']);
    expect(pictured()).toBe('home');

    const session = raid(VALE, job('dispatch', { x: HERE.x, y: HERE.y + 60 }));
    const only = session.plan!.extractionPoints.find((point) => point.mapId === VALE)!;
    const carrying = { ...session, plan: { ...session.plan!, contract: { ...session.plan!.contract!, requiredExitLabel: only.label } } };
    expect(thing(buildWireless(carrying, standing({ currentPosition: { x: only.position.x - 30, y: only.position.y } })), 'home').say).toBe(
      'The bike, to the east. Take the case to it!',
    );
  });

  it('names the way the needle points, along the walk, not as the crow flies', () => {
    // The bike lies west, but the walk there goes up the road first: the needle
    // under the clock points north, and Oak's words and his pin go with it - he
    // said "to the west" under a needle pointing north, and four of five fresh
    // players were sent two ways (usability retest, 15 Dec 2026).
    const exit = { label: 'WESTWARD ROAD', position: { x: HERE.x - 30, y: HERE.y } };
    const upTheRoad = { x: HERE.x, y: HERE.y - 6 };
    const home = thing(buildWireless(raid(VALE), standing({ nearestOpenExit: exit, towards: () => upTheRoad })), 'home');
    expect(home).toMatchObject({ bearing: 0, steps: 30, say: 'A bike, to the north. Ride it home!' });
  });

  it('opens on the way home while the compass is on it, and on what the raid is out for otherwise', () => {
    const session = raid(VALE, job('dispatch', { x: HERE.x, y: HERE.y + 60 }));
    const things = buildWireless(session, standing());
    expect(wirelessOpensOn(things, {})).toBe('job');
    expect(wirelessOpensOn(things, { compassOut: true })).toBe('home');
  });

  it('calls a hunter A HUNTER, with no face, until they have caught the player', () => {
    const unmet = thing(buildWireless(raid(VALE), standing({ hunter: hunter() })), 'hunter');
    expect(unmet).toMatchObject({ name: 'A HUNTER', unmet: true, tone: 'red', bearing: 0, steps: 40, say: 'Somebody is hunting you. Far off, north.' });
    expect(unmet.hot).toBeUndefined();

    const met = thing(buildWireless(raid(VALE), standing({ hunter: hunter({ met: true }) })), 'hunter');
    expect(met).toMatchObject({ name: 'LORELEI', say: 'Hunting you. Far off, north.' });
    expect(met.unmet).toBeUndefined();
  });

  it('never calls a hunter far off who is a short walk away, short of running', () => {
    // Ten steps off is on the screen: "10 steps away" over "Far off" was the set contradicting itself.
    const near = (steps: number, met = false) =>
      thing(buildWireless(raid(VALE), standing({ hunter: hunter({ met, distance: steps, position: { x: HERE.x, y: HERE.y - steps } }) })), 'hunter');
    expect(near(10)).toMatchObject({ steps: 10, say: 'Somebody is hunting you. Close by, north.' });
    expect(near(10, true).say).toBe('Hunting you. Close by, north.');
    expect(near(12).say).toBe('Somebody is hunting you. Close by, north.');
    expect(near(13).say).toBe('Somebody is hunting you. Far off, north.');
    expect(near(9).hot).toBeUndefined();
    expect(near(8)).toMatchObject({ hot: true, say: 'Just north of you. RUN!' });
  });

  it('says of a hunter who is about and has not seen the player only where they are', () => {
    const about = hunter({ distance: null, prowling: true, team: { species: ['shellder'], level: 9 }, yours: 5 });
    const plain = thing(buildWireless(raid(VALE), standing({ hunter: about })), 'hunter');
    expect(plain).toMatchObject({ name: 'A HUNTER', steps: 40, say: "To the north. Hasn't seen you yet." });
    expect(plain.hot).toBeUndefined();
    expect(thing(buildWireless(raid(VALE), standing({ hunter: about, mast: true })), 'hunter').say).toBe('Their best is Lv 9. Yours is Lv 5. Keep away!');
  });

  it("shows a hunter's team as dark shapes, and with Brock's mast in colour with how it stands against the player's", () => {
    const withTeam = hunter({ met: true, team: { species: ['shellder', 'seel'], level: 9 }, yours: 5 });
    const plain = thing(buildWireless(raid(VALE), standing({ hunter: withTeam })), 'hunter');
    expect(plain.team).toEqual({ species: ['shellder', 'seel'], dark: true });
    expect(plain.say).not.toMatch(/Lv/);

    const mast = thing(buildWireless(raid(VALE), standing({ hunter: withTeam, mast: true })), 'hunter');
    expect(mast.team).toEqual({ species: ['shellder', 'seel'], dark: false });
    expect(mast.say).toBe('Her best is Lv 9. Yours is Lv 5. Keep away!');
    const unmet = thing(buildWireless(raid(VALE), standing({ hunter: { ...withTeam, met: false }, mast: true })), 'hunter');
    expect(unmet.say).toBe('Their best is Lv 9. Yours is Lv 5. Keep away!');
    const even = thing(buildWireless(raid(VALE), standing({ hunter: { ...withTeam, yours: 9 }, mast: true })), 'hunter');
    expect(even.say).toBe('Her best is Lv 9. Yours is Lv 9. A fair fight!');
  });

  it('says RUN of a hunter close by, in red, whatever else it knows', () => {
    const close = hunter({ met: true, distance: 6, position: { x: HERE.x, y: HERE.y - 6 }, team: { species: ['shellder'], level: 9 }, yours: 5 });
    expect(thing(buildWireless(raid(VALE), standing({ hunter: close, mast: true })), 'hunter')).toMatchObject({ hot: true, say: 'Just north of you. RUN!' });
    const shaken = hunter({ distance: null, position: undefined, lostForMs: 7_400 });
    expect(thing(buildWireless(raid(VALE), standing({ hunter: shaken })), 'hunter').say).toBe('You got away! 8 seconds to hide. Go!');
    const hidden = hunter({ distance: null, position: undefined, offTheScent: true });
    expect(thing(buildWireless(raid(VALE), standing({ hunter: hidden })), 'hunter').say).toBe("You're hidden in here. Stay put!");
  });

  it('says to walk round the hard hunter', () => {
    const hard = { name: 'GIOVANNI', position: { x: HERE.x + 20, y: HERE.y }, design: 'giovanni', possessive: 'His', met: true } as const;
    expect(thing(buildWireless(raid(VALE), standing({ hardHunter: hard })), 'hard-hunter')).toMatchObject({
      name: 'GIOVANNI',
      tone: 'red',
      say: 'Far too strong for you. Walk round him!',
    });
    expect(thing(buildWireless(raid(VALE), standing({ hardHunter: { ...hard, met: false } })), 'hard-hunter')).toMatchObject({
      name: 'A HUNTER',
      unmet: true,
      say: 'Far too strong for you. Walk round them!',
    });
  });

  it('weighs the next gym against the team, and names its building only once its leader is met', () => {
    const [gym] = valeGyms();
    const next = { building: gym.building, design: gym.design, inside: { x: HERE.x + 40, y: HERE.y }, met: false, possessive: gym.possessive, levels: { leads: 12, yours: 5 } };
    expect(thing(buildWireless(raid(VALE), standing({ nextGym: next })), 'gym')).toMatchObject({
      name: 'THE GYM',
      unmet: true,
      tone: 'orange',
      say: 'Their best is Lv 12. Yours is Lv 5. Not yet!',
    });
    const met = thing(buildWireless(raid(VALE), standing({ nextGym: { ...next, met: true, levels: { leads: 12, yours: 12 } } })), 'gym');
    expect(met).toMatchObject({ name: gym.building.toUpperCase(), say: `${gym.possessive} best is Lv 12. Yours is Lv 12. You're ready!` });
    // Two out at once are met by two: one strong partner is not ready for them.
    const pair = (levels: { leads: number; yours: number; second?: number }): string | undefined =>
      thing(buildWireless(raid(VALE), standing({ nextGym: { ...next, met: true, levels: { ...levels, atOnce: 2 } } })), 'gym')?.say;
    expect(pair({ leads: 12, yours: 30 })).toBe(`${gym.possessive} best is Lv 12. Bring two at Lv 12 or more.`);
    expect(pair({ leads: 12, yours: 30, second: 5 })).toBe(`${gym.possessive} best is Lv 12. Bring two at Lv 12 or more.`);
    expect(pair({ leads: 12, yours: 30, second: 12 })).toContain("You're ready!");
    expect(pair({ leads: 12, yours: 5, second: 5 })).toContain('Not yet!');
    // After the way home as a rule, and first while the compass is after it.
    const session = raid(VALE, job('dispatch', { x: HERE.x, y: HERE.y + 60 }));
    expect(keys(buildWireless(session, standing({ nextGym: next })))).toEqual(['job', 'home', 'gym', 'you']);
    expect(keys(buildWireless(session, standing({ nextGym: next, gymLeads: true })))).toEqual(['job', 'gym', 'home', 'you']);
  });

  it('keeps a gym the cloud hides off the set, and only that one', () => {
    const gym = { building: 'Cerulean Gym', inside: { x: 450, y: 87 } };
    const nowhere = () => undefined;
    const there = () => 120;
    expect(gymOutOfTheCloud(gym, true, nowhere)).toBeUndefined();
    expect(gymOutOfTheCloud(gym, true, there)).toBe(gym);
    // With no cloud over the raid, a gym out of reach is behind a lock the raid can open.
    expect(gymOutOfTheCloud(gym, false, nowhere)).toBe(gym);
    expect(gymOutOfTheCloud(undefined, true, there)).toBeUndefined();
  });

  it("puts a favour's thing on the set while it is asked for, and says it is Oak's own when it is", () => {
    const parcel = ERRANDS.find((errand) => errand.id === 'oaks-parcel')!;
    const crate = ERRANDS.find((errand) => errand.id === 'brocks-crate')!;
    const session = raid(VALE, undefined, [parcel, crate]);
    const laid = (itemId: string) => session.plan!.loot[VALE].find((piece) => piece.itemId === itemId)!.position;
    const beside = standing({ currentPosition: { x: laid(parcel.itemId).x, y: laid(parcel.itemId).y - 5 } });
    const things = buildWireless(session, beside);
    expect(thing(things, `favour:${parcel.itemId}`)).toMatchObject({ name: "OAK'S PARCEL", tone: 'blue', steps: 5, say: 'My PARCEL! Just south of you.' });
    expect(thing(things, `favour:${crate.itemId}`).say).toMatch(/Go and get it!$/);
    // Only what somebody is waiting on.
    expect(buildWireless(session, { ...beside, favoursInHand: [crate.id] }).map((each) => each.id)).not.toContain(`favour:${parcel.itemId}`);
  });

  // Missions first-hour playtest, 6 Dec 2026: on mission 2's raid the compass
  // pointed to the key with no picture beside it, and the set had no key for
  // it, because a thing kept in a landmark's search is no piece of the loot.
  it("puts a mission's thing kept in a landmark's search on the set, as the compass's picture", () => {
    const key = ERRANDS.find((errand) => errand.id === 'bolthole-key')!;
    const hoard = { x: HERE.x + 4, y: HERE.y };
    const session = raid(VALE);
    expect(keys(buildWireless(session, standing({ favoursInHand: [key.id] })))).not.toContain(`favour:${key.itemId}`);
    const things = buildWireless(session, standing({ favoursInHand: [key.id], keptThing: { itemId: key.itemId, position: hoard } }));
    expect(thing(things, `favour:${key.itemId}`)).toMatchObject({ name: 'THE BOLTHOLE KEY', tone: 'blue', at: hoard, say: expect.stringMatching(/Go and get it!$/) as string });
    expect(compassThing(things, `favour:${key.itemId}`, undefined).thing?.id).toBe(`favour:${key.itemId}`);
    // Taken out of the hoard, it is in the pack, and nowhere to point at.
    session.manager.registerFoundItem(key.itemId, 1);
    const carried = thing(buildWireless(session, standing({ favoursInHand: [key.id], carried: () => 1, keptThing: { itemId: key.itemId, position: hoard } })), `favour:${key.itemId}`);
    expect(carried.say).toBe("You've got it! Get it home.");
    expect(carried.at).toBeUndefined();
    // Only while somebody is waiting on it.
    expect(keys(buildWireless(session, standing({ favoursInHand: [], keptThing: { itemId: key.itemId, position: hoard } })))).not.toContain(`favour:${key.itemId}`);
  });

  it('says how the player is doing: the clock, then the team, then the bag', () => {
    const you = (overrides: Partial<WirelessContext['you']>) => thing(buildWireless(raid(VALE), standing({ you: { ...YOU, ...overrides } })), 'you').say;
    expect(you({ enraged: true, remainingMs: 0 })).toBe('Time is up! Get home NOW!');
    expect(you({ remainingMs: 45_000, packFull: true })).toBe('Under a minute left. Get home!');
    expect(you({ hurt: true })).toBe('Your team is hurt. Be careful!');
    expect(you({ packFull: true })).toBe('Your bag is full. Come home!');
    expect(you({ remainingMs: 110_000 })).toBe('Two minutes left. Head for home!');
    // On a first raid's 2:30 that is half a minute in, and nothing to go home for.
    expect(you({ remainingMs: 110_000, shortClock: true, packEmpty: true })).toBe('Your bag is empty. Go and explore!');
    expect(you({ remainingMs: 45_000, shortClock: true })).toBe('Under a minute left. Get home!');
    expect(you({ packEmpty: true })).toBe('Your bag is empty. Go and explore!');
  });

  it('gives a bearing and steps only to what can be pointed at', () => {
    const things = buildWireless(raid(VALE, job('dispatch', HERE)), standing({ nearestOpenExit: { label: 'X', position: { x: HERE.x + 3, y: HERE.y - 3 } } }));
    // On the very tile: right here, and nothing for a needle to point along.
    expect(thing(things, 'job')).toMatchObject({ say: 'Right here! Go and get it!' });
    expect(thing(things, 'job').bearing).toBeUndefined();
    expect(thing(things, 'job').steps).toBeUndefined();
    expect(thing(things, 'home').bearing).toBe(45);
    expect(thing(things, 'home').steps).toBe(6);
    expect(6).toBeLessThanOrEqual(WIRELESS_NEAR_STEPS);
  });
});

describe("a favour on Oak's wireless", () => {
  const brock = ERRANDS.find((errand) => errand.id === 'brocks-crate')!;
  const crate = (session: ReturnType<typeof raid>, carried: number, favoursInHand?: readonly string[]) =>
    buildWireless(session, standing({ carried: (itemId) => (itemId === 'brocks-crate' ? carried : 0), ...(favoursInHand ? { favoursInHand } : {}) })).find(
      (each) => each.id === 'favour:brocks-crate',
    );

  it('says where the thing lies, then that it is in the pack and only counts at home', () => {
    const session = raid(VALE, undefined, [brock]);
    // Whose is on the key's name; where and which way is the line.
    expect(crate(session, 0)).toMatchObject({ name: "BROCK'S CRATE", tone: 'blue', say: expect.stringMatching(/ Go and get it!$/) as string });
    expect(crate(session, 0)?.bearing).toBeDefined();

    session.manager.registerFoundItem('brocks-crate', 1);
    const carried = crate(session, 1);
    expect(carried?.say).toBe("You've got it! Get it home.");
    // In the pack it is nowhere to point at.
    expect(carried?.bearing).toBeUndefined();
  });

  it('never says it is in the pack once it has been put down to make room', () => {
    const session = raid(VALE, undefined, [brock]);
    session.manager.registerFoundItem('brocks-crate', 1);
    expect(crate(session, 0)?.say).toBe("You put it down. It'll be back next raid.");
  });

  it("has no key for a favour already done, though the thing is laid again for what it is", () => {
    // After Bill had his Old Amber the radio still called it Bill's errand (AI playtest, 22 Nov 2026).
    const session = raid(VALE, undefined, [brock]);
    expect(crate(session, 0, ['brocks-crate'])).toBeDefined();
    expect(crate(session, 0, [])).toBeUndefined();
  });
});

describe("what the pack opens, on Oak's wireless", () => {
  const ROUTE = 'route-1';
  const beside = (session: ReturnType<typeof raid>, carried: readonly string[], overrides: Partial<WirelessContext> = {}) =>
    buildWireless(
      session,
      standing({ currentMapId: ROUTE, currentPosition: { x: 50, y: 24 }, carried: (itemId) => (carried.includes(itemId) ? 1 : 0), ...overrides }),
    );
  const gates = (things: readonly WirelessThing[]) => things.filter((each) => each.id.startsWith('gate:'));

  it('has a key for a shut way home whose key is carried, green as a way home is, and says what opens it', () => {
    const [gate] = gates(beside(raid(ROUTE), ['paddock-key']));
    expect(gate).toMatchObject({ id: 'gate:PADDOCK GATE', name: 'A LOCKED GATE', tone: 'green', say: expect.stringMatching(/ Your PADDOCK KEY opens it!$/) as string });
    expect(gate.bearing).toBeDefined();
  });

  it('has one for rubble a carried Pickaxe digs out', () => {
    expect(gates(beside(raid(ROUTE), ['pickaxe']))).toEqual([expect.objectContaining({ id: 'gate:FALLEN CUT', name: 'A BLOCKED WAY', say: expect.stringMatching(/ Your PICKAXE opens it!$/) as string })]);
  });

  it('has none with nothing in the pack to open it, or once it is open', () => {
    expect(gates(beside(raid(ROUTE), []))).toEqual([]);
    const opened = raid(ROUTE);
    opened.exitsOpened = ['PADDOCK GATE', 'FALLEN CUT'];
    expect(gates(beside(opened, ['paddock-key', 'pickaxe']))).toEqual([]);
  });

  it('has a locked box only for a pack with a Lockpick, and not once it has been opened', () => {
    const box = (carried: readonly string[], opened: readonly string[] = []) =>
      beside(raid(ROUTE), carried, { currentPosition: { x: 45, y: 24 }, activatedPoiIds: new Set(opened) }).find((each) => each.id === 'box');
    // To a pack with no pick it is a box that refuses, and nowhere to send anybody.
    expect(box([])).toBeUndefined();
    expect(box(['lockpick'])).toMatchObject({ name: 'A LOCKED BOX', tone: 'gold', say: expect.stringMatching(/ Your LOCKPICK opens it!$/) as string });
    // The nearest one: PACKER'S CHEST, a step west. Opened, the set moves on to the next or has none.
    const nearest = box(['lockpick'])!;
    const next = box(['lockpick'], ['route-1-packers-chest']);
    expect(next?.at).not.toEqual(nearest.at);
  });
});

describe("the rare things on Oak's wireless", () => {
  it('has a shiny caught this raid, and an ordinary catch not at all', () => {
    const session = raid(VALE);
    const shiny = new Pokemon(BULBASAUR, 4);
    shiny.shiny = true;
    session.manager.registerCaughtPokemon(new Pokemon(BULBASAUR, 3));
    session.manager.registerCaughtPokemon(shiny);
    expect(buildWireless(session, standing()).filter((each) => each.id.startsWith('shiny'))).toEqual([
      expect.objectContaining({ name: 'SHINY BULBASAUR', say: "A shiny! It's only yours if you get home." }),
    ]);
  });

  it('says where the grass glitters and never what is in it, and nothing once something has been through it', () => {
    const session = raid(VALE);
    const shimmer = session.plan!.shimmer!;
    expect(shimmer).toBeDefined();
    const glitter = () => buildWireless(session, standing()).find((each) => each.id === 'glitter');
    expect(glitter()).toMatchObject({ name: 'GLITTER', at: shimmer.position, say: expect.stringMatching(/ Something rare is in that grass!$/) as string });
    expect(`${glitter()!.name} ${glitter()!.say}`.toLowerCase()).not.toContain(shimmer.speciesId);
    session.shimmerMet = true;
    expect(glitter()).toBeUndefined();
  });

  it("has the omen only once its shadow has crossed, by the bird's name and the way it went", () => {
    const plain = raid(VALE);
    const session = { ...plain, plan: { ...plain.plan!, omen: { speciesId: 'zapdos' as const, atMs: 60_000 } }, omenSeen: false };
    // Mill Square: the Power Station lies three districts east and one north - east, to the nearest of eight.
    const omen = () => buildWireless(session, standing({ currentPosition: { x: 94, y: 160 } })).find((each) => each.id === 'omen');
    expect(omen()).toBeUndefined();
    session.omenSeen = true;
    expect(omen()).toMatchObject({ name: 'ZAPDOS', tone: 'gold', say: 'That shadow! It flew off to the east.' });
    expect(omen()?.bearing).toBeDefined();
  });

  it('has no glitter on a map with no patch', () => {
    const session = raid('floodplain-relay');
    expect(session.plan!.shimmer).toBeUndefined();
    expect(buildWireless(session, standing({ currentMapId: 'floodplain-relay' })).some((each) => each.id === 'glitter')).toBe(false);
  });
});

describe("the treasure chest on Oak's wireless", () => {
  const whole = raidConditions(new Date(2026, 10, 7, 12), [], [], true, []);

  /** A raid on the vale from the Moor Top, with the chart whole or not and MISTY beaten or not. */
  function valeRaid(chartWhole: boolean, beaten: readonly string[], secretsFound: readonly string[] = []) {
    const manager = new RunManager();
    manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: VALE, durationMs: 300_000 });
    const plan = generateRunPlan(7, undefined, 'greystone-vale-moor-top', undefined, undefined, beaten, undefined, undefined, undefined, undefined, undefined, undefined, {
      conditions: { ...whole, chartWhole },
      known: { secretsFound, giftsReceived: [] },
    });
    return createActiveRunSession(manager, {}, {}, [], [], [], plan);
  }

  /** The set from where that raid landed, every walk measured on the map as it stands with those bosses beaten. */
  const setFor = (session: ReturnType<typeof valeRaid>, opened: readonly string[], carried = 1) => {
    const map = getWorldMap(VALE, opened);
    const from = session.plan!.insertion.position;
    return buildWireless(session, standing({ currentPosition: from, stepsTo: walkingStepsFrom(from, map.collision, map.links), carried: () => carried }));
  };

  it('has no key for it on a raid that set out without the whole chart', () => {
    expect(setFor(valeRaid(false, [MISTY_BOSS_ID]), [MISTY_BOSS_ID]).some((each) => each.id === 'chart')).toBe(false);
  });

  it('is the first key, gold, with the X to walk to and what to do there', () => {
    const things = setFor(valeRaid(true, [MISTY_BOSS_ID]), [MISTY_BOSS_ID]);
    expect(things[0]).toMatchObject({ id: 'chart', name: TREASURE_GOAL.prize.toUpperCase(), tone: 'gold', say: expect.stringMatching(/ Dig under the X!$/) as string });
    expect(things[0].steps).toBeGreaterThan(0);
    expect(things[0].say).not.toContain('MISTY');
  });

  it('says MISTY is in the way while the cove cannot be walked to, and points nowhere', () => {
    const chest = setFor(valeRaid(true, []), [])[0];
    expect(chest).toMatchObject({ id: 'chart', say: COAST_SHUT_LINE });
    expect(chest.bearing).toBeUndefined();
  });

  it('turns to carrying it home once it is dug up, and is off the set once it has been home', () => {
    const session = valeRaid(true, [MISTY_BOSS_ID]);
    session.manager.registerFoundItem(CHEST_ITEM_ID);
    expect(setFor(session, [MISTY_BOSS_ID])[0]).toMatchObject({ id: 'chart', say: "You've got it! Get it home." });
    expect(setFor(session, [MISTY_BOSS_ID], 0)[0]).toMatchObject({ id: 'chart', say: "You put it down. It'll be back next raid." });
    expect(setFor(valeRaid(true, [MISTY_BOSS_ID], [CHEST_ITEM_ID]), [MISTY_BOSS_ID]).some((each) => each.id === 'chart')).toBe(false);
  });
});

describe('what the compass under the clock is after', () => {
  const things = (): readonly WirelessThing[] => buildWireless(raid(VALE, job('dispatch', { x: HERE.x, y: HERE.y + 60 }), [ERRANDS.find((errand) => errand.id === 'brocks-crate')!]), standing({ nearestOpenExit: { label: 'X', position: { x: HERE.x - 9, y: HERE.y } } }));

  it("is the raid's own errand until the player asks for something else", () => {
    expect(compassThing(things(), 'job', undefined)).toMatchObject({ thing: { id: 'job' }, asked: false });
    expect(compassThing(things(), 'home', undefined)).toMatchObject({ thing: { id: 'home' }, asked: false });
    // An errand with no key on the set has no picture, and is still nobody's asking.
    expect(compassThing(things(), 'catch', undefined)).toEqual({ thing: undefined, asked: false });
    expect(compassThing(things(), undefined, undefined)).toEqual({ thing: undefined, asked: false });
  });

  it('is the thing the set was tuned to and put away on, whatever the raid is going for', () => {
    expect(compassThing(things(), 'job', 'favour:brocks-crate')).toMatchObject({ thing: { id: 'favour:brocks-crate' }, asked: true });
    expect(compassThing(things(), 'job', 'home')).toMatchObject({ thing: { id: 'home', tone: 'green' }, asked: true });
  });

  it("goes back to the raid's own errand once the thing asked for is got or gone, or has nowhere to point at", () => {
    // Nothing by that key is out here any more.
    expect(compassThing(things(), 'job', 'favour:oaks-parcel')).toMatchObject({ thing: { id: 'job' }, asked: false });
    // YOU has no place: tuned to it, the compass is the raid's own again.
    expect(things().find((each) => each.id === 'you')?.at).toBeUndefined();
    expect(compassThing(things(), 'job', 'you')).toMatchObject({ thing: { id: 'job' }, asked: false });
  });

  it('keeps to its own errand while it is held to it, whatever was asked', () => {
    // The last thirty seconds are for the way out, and a new save's first catch for the catch.
    expect(compassThing(things(), 'home', 'job', true)).toMatchObject({ thing: { id: 'home' }, asked: false });
  });
});

describe('what Oak says of the thing the player stands facing', () => {
  const AHEAD = { x: HERE.x, y: HERE.y - 1 };
  const session = () => raid(VALE);
  const set = (of = session(), context = standing()) => buildWireless(of, context);

  it('opens on a thing the set already has a key for, and adds nothing', () => {
    const things = set();
    expect(withFaced(things, { kind: 'thing', id: 'home' }, session(), standing())).toEqual({ things, opensOn: 'home' });
    // A key that has gone since: the set opens as it would have.
    expect(withFaced(things, { kind: 'thing', id: 'favour:oaks-parcel' }, session(), standing())).toEqual({ things, opensOn: undefined });
  });

  it("says a boss's shut gate is locked and who has the key, and points at them", () => {
    const keeper = { x: HERE.x + 6, y: HERE.y - 9 };
    const faced = withFaced(set(), { kind: 'gate', at: AHEAD, label: 'CLIFF ROAD', keeper }, session(), standing());
    expect(faced.opensOn).toBe(FACED_ID);
    expect(faced.things[0]).toMatchObject({
      id: FACED_ID,
      name: 'CLIFF ROAD',
      tone: 'gold',
      at: keeper,
      steps: 15,
      say: 'Locked! A trainer nearby has the key. Win the battle to get it.',
    });
    // Every other key is still there, after it.
    expect(faced.things.slice(1)).toEqual(set());
    // A gym leader is nobody nearby: the gate asks for the badge its caption names.
    expect(withFaced(set(), { kind: 'gate', at: AHEAD, label: 'CLIFF ROAD', keeper, badge: 'SOUL BADGE' }, session(), standing()).things[0]).toMatchObject({
      at: keeper,
      say: 'Locked! The SOUL BADGE opens it. Win it at the GYM!',
    });
    // With the keeper somewhere else, the pin is the gate.
    expect(withFaced(set(), { kind: 'gate', at: AHEAD, label: 'CLIFF ROAD' }, session(), standing()).things[0]).toMatchObject({ at: AHEAD });
  });

  it('says what opens a locked box, and that the pack has it when it has', () => {
    expect(withFaced(set(), { kind: 'box', at: AHEAD }, session(), standing()).things[0]).toMatchObject({
      id: FACED_ID,
      name: 'A LOCKED BOX',
      say: 'Locked! A LOCKPICK opens it.',
    });
    const picking = standing({ carried: (itemId) => (itemId === 'lockpick' ? 1 : 0) });
    expect(withFaced(set(), { kind: 'box', at: AHEAD }, session(), picking).things[0]).toMatchObject({ say: 'Your LOCKPICK opens it!' });
  });

  it("says the glittering grass in front is worth going into, on the set's own key for it", () => {
    const glittering = session();
    const at = glittering.plan!.shimmer!.position;
    const things = set(glittering);
    const faced = withFaced(things, { kind: 'glitter', at }, glittering, standing());
    expect(faced.opensOn).toBe('glitter');
    expect(faced.things.map((each) => each.id)).toEqual(things.map((each) => each.id));
    expect(faced.things.find((each) => each.id === 'glitter')?.say).toBe('Ooh! Something rare is hiding in there. Go on in!');
  });

  it('says a guard is sitting on treasure', () => {
    expect(withFaced(set(), { kind: 'guard', at: { x: HERE.x, y: HERE.y - 3 }, name: 'SNORLAX' }, session(), standing()).things[0]).toMatchObject({
      id: FACED_ID,
      name: 'TREASURE',
      steps: 3,
      say: 'That SNORLAX is sitting on treasure!',
    });
  });

  it('says a ride in front takes you home, as the ride it is', () => {
    const ride = (vehicle: 'bike' | 'boat' | 'bird' | 'minecart', open = true) =>
      withFaced(set(), { kind: 'ride', at: AHEAD, label: 'Somewhere', vehicle, open }, session(), standing()).things[0];
    expect(ride('bike')).toMatchObject({ id: FACED_ID, name: 'A BIKE', tone: 'green', say: "That bike takes you home. Hop on when you're ready." });
    expect(ride('boat').say).toBe("That boat takes you home. Hop in when you're ready.");
    expect(ride('bird').say).toBe("That PIDGEOT takes you home. Climb on when you're ready.");
    expect(ride('minecart').say).toBe("That minecart takes you home. Hop in when you're ready.");
    expect(ride('bike', false).say).toBe('That bike is shut for now!');
  });

  it("says it on WAY HOME's own key when that is the very ride in front", () => {
    const at = { x: HERE.x + 1, y: HERE.y };
    const context = standing({ nearestOpenExit: { label: 'Mill Gate', position: at } });
    const things = set(session(), context);
    const faced = withFaced(things, { kind: 'ride', at, label: 'Mill Gate', vehicle: 'bike', open: true }, session(), context);
    expect(faced.opensOn).toBe('home');
    expect(faced.things).toHaveLength(things.length);
    expect(faced.things.find((each) => each.id === 'home')?.say).toBe("That bike takes you home. Hop on when you're ready.");
  });

  it('says a ride that cannot carry the job cannot, rather than sending the job home on it', () => {
    const carrying = raid(VALE, job('dispatch', { x: HERE.x, y: HERE.y + 60 }, { requiredExitLabel: 'The One Bike' }));
    const faced = withFaced(set(carrying), { kind: 'ride', at: AHEAD, label: 'Another Bike', vehicle: 'bike', open: true }, carrying, standing());
    expect(faced.things[0].say).toBe("That bike takes you home, but it can't carry the case!");
  });

  it('says every line in the window', () => {
    const lines = [
      withFaced(set(), { kind: 'gate', at: AHEAD, label: 'CLIFF ROAD' }, session(), standing()),
      ...valeGyms().map((gym) => withFaced(set(), { kind: 'gate', at: AHEAD, label: 'CLIFF ROAD', badge: gym.badge.toUpperCase() }, session(), standing())),
      withFaced(set(), { kind: 'box', at: AHEAD }, session(), standing()),
      // The longest name a Kanto Pokémon has.
      withFaced(set(), { kind: 'guard', at: AHEAD, name: 'FEAROW'.padEnd(10, 'W') }, session(), standing()),
      ...(['bike', 'boat', 'bird', 'minecart'] as const).map((vehicle) => withFaced(set(), { kind: 'ride', at: AHEAD, label: 'x', vehicle, open: true }, session(), standing())),
    ].map((faced) => faced.things[0].say);
    for (const line of lines) {
      expect(wirelessFits(line), line).toBe(true);
    }
  });
});

describe("what Oak says sits in the wireless's window", () => {
  const WAYS: readonly GridPosition[] = [
    { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }, { x: -1, y: -1 },
  ];
  const longestPlace = districtsForMap(VALE)
    .map((district) => district.name)
    .sort((one, other) => other.length - one.length)[0];
  const places: readonly WirelessContext['place'][] = [
    undefined,
    ...Object.values(PLACE_LOOKS).map((look) => (tile: GridPosition) => (tile.x === HERE.x && tile.y === HERE.y ? { look: 'here' } : { look })),
    (tile: GridPosition) => (tile.x === HERE.x && tile.y === HERE.y ? { name: 'MILLBROOK' } : { name: longestPlace, look: PLACE_LOOKS['power-plant'] }),
  ];

  /** Every thing the set can hold, said from every side, far and near, in every kind of place. */
  function everything(): { readonly thing: WirelessThing; readonly why: string }[] {
    const said: { thing: WirelessThing; why: string }[] = [];
    const templates = ['dispatch', 'survey', 'resupply', 'sealed'] as const;
    for (const way of WAYS) {
      for (const far of [5, 90]) {
        const at = { x: HERE.x + way.x * far, y: HERE.y + way.y * far };
        for (const place of places) {
          const base = { ...(place ? { place } : {}) };
          for (const template of templates) {
            const contract = job(template, at, {
              markers: [
                { ...FIRST_CONTRACT.markers[0], position: at, carriedIn: [{ itemId: 'super-potion', quantity: 3 }] },
                { ...FIRST_CONTRACT.markers[0], id: 'second', position: at },
              ],
              sealedBehind: { gateLabel: 'THE MOOR GATE', bossName: 'WARDEN HOLT' },
            });
            const session = raid(VALE, contract);
            session.manager.registerContractStep(contract.markers[1].id);
            for (const things of [
              buildWireless(session, standing(base)),
              buildWireless(session, standing({ ...base, stepsTo: () => undefined })),
            ]) {
              said.push(...things.map((each) => ({ thing: each, why: `${template} ${far} ${way.x},${way.y}` })));
            }
          }
          const session = raid(VALE, undefined, ERRANDS);
          for (const rival of EVERY_HUNTER) {
            for (const met of [true, false]) {
              for (const mast of [true, false]) {
                const context = standing({
                  ...base,
                  mast,
                  firstCatch: { name: 'Pidgey', position: at },
                  stake: { words: '₽1,250', position: at, itemId: 'money' },
                  nearestOpenExit: { label: 'X', position: at },
                  ride: () => 'bird',
                  hardHunter: { name: rival.name, position: at, design: rival.design, possessive: rival.possessive, met },
                  nextGym: { building: 'Cerulean Gym', inside: at, met, possessive: 'Her', ...(mast ? { levels: { leads: 100, yours: 100, ...(met ? { atOnce: 2 } : {}) } } : {}) },
                });
                // After the player, and about without having seen them.
                for (const prowling of [false, true]) {
                  const after: WirelessHunter = {
                    name: rival.name,
                    design: rival.design,
                    possessive: rival.possessive,
                    met,
                    position: at,
                    distance: prowling ? null : far,
                    ...(prowling ? { prowling: true } : {}),
                    alertDistance: 8,
                    team: { species: ['shellder', 'seel'], level: 100 },
                    yours: 100,
                  };
                  said.push(
                    ...buildWireless(session, { ...context, hunter: after }).map((each) => ({
                      thing: each,
                      why: `${rival.id} met:${met} mast:${mast} prowling:${prowling} ${far} ${way.x},${way.y}`,
                    })),
                  );
                }
              }
            }
          }
        }
      }
    }
    return said;
  }

  const said = everything();

  it('in two rows at most, beside a team where there is one', () => {
    const over = said.filter(({ thing: each }) => !wirelessFits(each.say, each.team !== undefined));
    expect([...new Set(over.map(({ thing: each, why }) => `${each.id}: ${each.say} (${why})`))].slice(0, 12)).toEqual([]);
    // The sweep says something of everything the set can hold.
    const kinds = new Set(said.map(({ thing: each }) => each.id.split(':')[0]));
    expect([...kinds]).toEqual(expect.arrayContaining(['catch', 'favour', 'gym', 'hard-hunter', 'home', 'hunter', 'job', 'prize', 'you']));
  });

  it('with its second row never one word alone, unless that word is a sentence', () => {
    const alone = [...new Set(said.map(({ thing: each }) => wirelessLaidOut(each.say, each.team !== undefined)))].filter((laid) => {
      const rows = laid.split('\n');
      return rows.length > 2 || (rows.length === 2 && !rows[1].includes(' ') && !/[.!?]$/.test(rows[0]));
    });
    expect(alone.slice(0, 12)).toEqual([]);
  });

  it('with a name that leaves room to say how far', () => {
    const cramped = said.filter(
      ({ thing: each }) => each.steps !== undefined && wirelessStepsLabel(each.name, 999, { picture: !each.unmet, pin: each.tone !== undefined, ribbon: each.mission !== undefined }) === '',
    );
    expect([...new Set(cramped.map(({ thing: each }) => each.name))]).toEqual([]);
  });

  it('in plain words: nothing a newcomer would have to look up', () => {
    const jargon = /\b(bank|banks|banked|extract|extraction|haul|landmark|contract|stake|unpaid|objective|waypoint|dispatch|resupply|survey)\b/i;
    const lines = [...new Set(said.map(({ thing: each }) => each.say))];
    expect(lines.filter((line) => jargon.test(line))).toEqual([]);
    // One line each: nothing Oak says is a paragraph.
    expect(lines.filter((line) => line.length > WIRELESS_LONGEST_SAY)).toEqual([]);
  });
});
