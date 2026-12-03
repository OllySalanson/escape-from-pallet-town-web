import { describe, expect, it } from 'vitest';
import { Pokemon, BULBASAUR } from '../pokemon';
import { RunManager } from '../run';
import { createActiveRunSession } from '../run/RunSession';
import { generateRunPlan, RUN_INSERTIONS, type RunInsertionId, requireInsertion } from '../run/runGeneration';
import { ERRANDS, errandLoot } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import { districtsForMap } from '../world/districts';
import { EVERY_HUNTER } from '../world/hunters';
import { PLACE_LOOKS } from '../world/placeLooks';
import { valeGyms } from '../world/valeQuarters';
import { wirelessFits, wirelessLaidOut, wirelessStepsLabel } from '../ui/oakWirelessWords';
import { FIRST_CONTRACT, type RaidContract } from './contracts';
import { objectivesForContract } from './RunObjectives';
import { buildWireless, WIRELESS_NEAR_STEPS, wirelessOpensOn, type WirelessContext, type WirelessHunter, type WirelessThing } from './oakWireless';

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
    name: 'Sealed dispatch',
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
    expect(thing(dark, 'job')).toMatchObject({ name: 'SEALED DISPATCH', bearing: 180, steps: 60, say: 'In the woods to the south. Go and get it!' });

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
    expect(thing(buildWireless(raid(VALE, resupply), standing()), 'job').say).toBe('To the east. Leave 2 POTION there!');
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

    const session = raid(VALE, job('dispatch', { x: HERE.x, y: HERE.y + 60 }));
    const only = session.plan!.extractionPoints.find((point) => point.mapId === VALE)!;
    const carrying = { ...session, plan: { ...session.plan!, contract: { ...session.plan!.contract!, requiredExitLabel: only.label } } };
    expect(thing(buildWireless(carrying, standing({ currentPosition: { x: only.position.x - 30, y: only.position.y } })), 'home').say).toBe(
      'The bike, to the east. Take the case to it!',
    );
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
    // After the way home as a rule, and first while the compass is after it.
    const session = raid(VALE, job('dispatch', { x: HERE.x, y: HERE.y + 60 }));
    expect(keys(buildWireless(session, standing({ nextGym: next })))).toEqual(['job', 'home', 'gym', 'you']);
    expect(keys(buildWireless(session, standing({ nextGym: next, gymLeads: true })))).toEqual(['job', 'gym', 'home', 'you']);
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

  it('says how the player is doing: the clock, then the team, then the bag', () => {
    const you = (overrides: Partial<WirelessContext['you']>) => thing(buildWireless(raid(VALE), standing({ you: { ...YOU, ...overrides } })), 'you').say;
    expect(you({ enraged: true, remainingMs: 0 })).toBe('Time is up! Get home NOW!');
    expect(you({ remainingMs: 45_000, packFull: true })).toBe('Under a minute left. Get home!');
    expect(you({ hurt: true })).toBe('Your team is hurt. Be careful!');
    expect(you({ packFull: true })).toBe('Your bag is full. Come home!');
    expect(you({ remainingMs: 110_000 })).toBe('Two minutes left. Head for home!');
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
                  stake: { words: '₽1,250', position: at, money: true },
                  nearestOpenExit: { label: 'X', position: at },
                  ride: () => 'bird',
                  hardHunter: { name: rival.name, position: at, design: rival.design, possessive: rival.possessive, met },
                  nextGym: { building: 'Cerulean Gym', inside: at, met, possessive: 'Her', ...(mast ? { levels: { leads: 100, yours: 100 } } : {}) },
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
      ({ thing: each }) => each.steps !== undefined && wirelessStepsLabel(each.name, 999, { picture: !each.unmet, pin: each.tone !== undefined }) === '',
    );
    expect([...new Set(cramped.map(({ thing: each }) => each.name))]).toEqual([]);
  });

  it('in plain words: nothing a newcomer would have to look up', () => {
    const jargon = /\b(bank|banks|banked|extract|extraction|haul|landmark|contract|stake|unpaid|objective|waypoint|dispatch|resupply|survey)\b/i;
    const lines = [...new Set(said.map(({ thing: each }) => each.say))];
    expect(lines.filter((line) => jargon.test(line))).toEqual([]);
    // One line each: nothing Oak says is a paragraph.
    expect(lines.filter((line) => line.length > 72)).toEqual([]);
  });
});
