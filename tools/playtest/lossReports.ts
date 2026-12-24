// Lost raids as the game's own reports, for `lossFrames.mjs` to open the loss
// card on without playing a raid: a new save's first raid lost to an EEVEE
// with JOY's MEDICINE BAG in the pack (as `lossCard.mjs` plays it), the same
// shape as Olly's raid lost to the clock of 25 Nov 2026, one lost to VENUS &
// PLUTO, whose names take the most room, and a full party lost with a full
// pack, the most the card has to stand.
//
//   npx vite-node tools/playtest/lossReports.ts <out dir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { Bag } from '../../src/game/items';
import { BULBASAUR, CHARMANDER, PIKACHU, Pokemon, SPECIES_BY_ID, SQUIRTLE } from '../../src/game/pokemon';
import { RunManager, type ItemStack } from '../../src/game/run/RunManager';
import { buildExtractionReport } from '../../src/game/run/extractionReport';
import { buildWipeSettlement } from '../../src/game/run/raidSettlement';

const out = process.argv[2] ?? 'loss-reports';
mkdirSync(out, { recursive: true });

interface Loss {
  readonly party: readonly Pokemon[];
  readonly items: readonly ItemStack[];
  readonly secure?: { readonly pokemon?: readonly Pokemon[]; readonly items?: readonly ItemStack[]; readonly partner?: Pokemon };
  readonly cause: 'defeated' | 'timer';
  readonly waiting?: { readonly pokemon: readonly Pokemon[]; readonly items: readonly ItemStack[]; readonly at: { readonly mapId: 'greystone-vale'; readonly tile: { readonly x: number; readonly y: number } } };
  readonly foe?: Pokemon;
  readonly beatenBy?: string;
  readonly knockedOutBy?: string;
  readonly hunter?: keyof typeof HUNTERS;
}

function lost({ party, items, secure = {}, cause, waiting, foe, beatenBy, knockedOutBy, hunter }: Loss) {
  const manager = new RunManager();
  manager.startRun({ party: [...party], items: [...items], packItemId: 'raid-pack' }, { mapId: 'greystone-vale', durationMs: 300_000, secureGrid: { width: 6, height: 3 } }, secure);
  manager.tick(cause === 'timer' ? 300_000 : 43_000);
  if (cause === 'defeated') for (const member of party) member.takeDamage(member.maxHp);
  const result = manager.resolveWipe(secure);
  const carriedOut = new Bag(Object.fromEntries(items.map(({ itemId, quantity }) => [itemId, quantity]))).toJSON();
  const wipe = buildWipeSettlement(secure.items ?? [], carriedOut);
  return buildExtractionReport({
    outcome: 'WIPED',
    cause,
    snapshot: manager.snapshot(),
    durationMs: 300_000,
    lost: { pokemon: result.lostPokemon, items: wipe.destroyedItems },
    carriedOut,
    ...(waiting ? { waiting } : {}),
    ...(foe ? { foe, lostTo: 'trainer' as const } : {}),
    ...(beatenBy ? { beatenBy } : {}),
    ...(knockedOutBy ? { knockedOutBy } : {}),
    ...(hunter ? { hunter } : {}),
    restocked: [{ itemId: 'satchel', quantity: 1 }],
    fitToRaid: false,
    saved: true,
  });
}

/** By the fountain in Mill Square, and on the road east of it. */
const BY_THE_FOUNTAIN = { mapId: 'greystone-vale', tile: { x: 94, y: 163 } } as const;
const ON_THE_ROAD = { mapId: 'greystone-vale', tile: { x: 120, y: 158 } } as const;

const bulbasaur = new Pokemon(BULBASAUR, 5);
const pidgey = new Pokemon(SPECIES_BY_ID.pidgey, 4);
const sandshrew = new Pokemon(SPECIES_BY_ID.sandshrew, 4);
/** `HUNTER=bruno` is whose the raid lost to a hunter is: what they lead with, and what it did. */
const HUNTERS = {
  lorelei: { foe: 'shellder', beatenBy: 'Damage: SHELLDER hit for about 7 a turn, you for about 2.', knockedOutBy: "Knocked out by LORELEI's SHELLDER." },
  lance: { foe: 'ekans', beatenBy: "Knocked out by EKANS's POISON STING.", knockedOutBy: "Knocked out by LANCE's EKANS." },
  blue: { foe: 'eevee', beatenBy: "Knocked out by EEVEE's TACKLE.", knockedOutBy: "Knocked out by BLUE's EEVEE." },
  agatha: { foe: 'zubat', beatenBy: "Knocked out by ZUBAT's LEECH LIFE.", knockedOutBy: "Knocked out by AGATHA's ZUBAT." },
  bruno: { foe: 'mankey', beatenBy: "Knocked out by MANKEY's LOW KICK.", knockedOutBy: "Knocked out by BRUNO's MANKEY." },
} as const;
const hunter = (process.env.HUNTER ?? 'lorelei') as keyof typeof HUNTERS;
const reports = {
  // Two caught on one raid: THE LOCKER held the first, and the second waits where they fell.
  caught: lost({
    party: [bulbasaur, pidgey, sandshrew],
    items: [{ itemId: 'potion', quantity: 1 }, { itemId: 'poke-ball', quantity: 3 }],
    secure: { partner: bulbasaur, pokemon: [pidgey] },
    cause: 'defeated',
    waiting: { pokemon: [sandshrew], items: [{ itemId: 'medicine-bag', quantity: 1 }, { itemId: 'money', quantity: 48 }], at: ON_THE_ROAD },
    foe: new Pokemon(SPECIES_BY_ID.eevee, 6),
    beatenBy: "Knocked out by EEVEE's TACKLE.",
    knockedOutBy: "Knocked out by EEVEE's TACKLE.",
  }),
  first: lost({
    party: [bulbasaur],
    items: [{ itemId: 'potion', quantity: 2 }, { itemId: 'poke-ball', quantity: 3 }],
    secure: { partner: bulbasaur, items: [{ itemId: 'potion', quantity: 2 }] },
    cause: 'defeated',
    waiting: { pokemon: [], items: [{ itemId: 'medicine-bag', quantity: 1 }, { itemId: 'money', quantity: 32 }], at: BY_THE_FOUNTAIN },
    foe: new Pokemon(SPECIES_BY_ID.eevee, 6),
    beatenBy: "Knocked out by EEVEE's TACKLE.",
    knockedOutBy: "Knocked out by EEVEE's TACKLE.",
  }),
  // And lost to two people at once, the longest name anything is fought for: three lines of it on a small phone.
  pair: lost({
    party: [bulbasaur],
    items: [{ itemId: 'potion', quantity: 3 }, { itemId: 'poke-ball', quantity: 3 }],
    secure: { partner: bulbasaur, items: [{ itemId: 'potion', quantity: 3 }] },
    cause: 'defeated',
    foe: new Pokemon(SPECIES_BY_ID.meowth, 6),
    beatenBy: "Knocked out by MEOWTH's SCRATCH.",
    knockedOutBy: "Knocked out by VENUS & PLUTO's MEOWTH.",
  }),
  // The same raid lost to a hunter with a plate of their own.
  hunter: lost({
    party: [bulbasaur],
    items: [{ itemId: 'potion', quantity: 2 }, { itemId: 'poke-ball', quantity: 3 }],
    secure: { partner: bulbasaur, items: [{ itemId: 'potion', quantity: 2 }] },
    cause: 'defeated',
    waiting: { pokemon: [], items: [{ itemId: 'medicine-bag', quantity: 1 }, { itemId: 'money', quantity: 32 }], at: BY_THE_FOUNTAIN },
    foe: new Pokemon(SPECIES_BY_ID[HUNTERS[hunter].foe], 6),
    beatenBy: HUNTERS[hunter].beatenBy,
    knockedOutBy: HUNTERS[hunter].knockedOutBy,
    hunter,
  }),
  clock: (() => {
    const squirtle = new Pokemon(SQUIRTLE, 9);
    const pikachu = new Pokemon(PIKACHU, 9);
    return lost({
      party: [squirtle, pikachu, new Pokemon(SPECIES_BY_ID.pidgey, 6), new Pokemon(SPECIES_BY_ID.magikarp, 5)],
      items: [{ itemId: 'potion', quantity: 2 }],
      secure: { pokemon: [pikachu], partner: squirtle },
      cause: 'timer',
    });
  })(),
  full: (() => {
    const party = [new Pokemon(SPECIES_BY_ID.charmeleon, 18), new Pokemon(PIKACHU, 14), new Pokemon(SPECIES_BY_ID.pidgeotto, 17), new Pokemon(SQUIRTLE, 12), new Pokemon(CHARMANDER, 11), new Pokemon(SPECIES_BY_ID.geodude, 12)];
    return lost({
      party,
      items: ['potion', 'poke-ball', 'antidote', 'super-potion', 'great-ball', 'repel'].map((itemId) => ({ itemId, quantity: 2 })),
      secure: { partner: party[0], pokemon: [party[1]], items: [{ itemId: 'super-potion', quantity: 2 }, { itemId: 'potion', quantity: 2 }, { itemId: 'great-ball', quantity: 1 }, { itemId: 'antidote', quantity: 1 }] },
      cause: 'defeated',
      waiting: { pokemon: [new Pokemon(SPECIES_BY_ID.rattata, 6)], items: [{ itemId: 'bolthole-key', quantity: 1 }, { itemId: 'money', quantity: 140 }, { itemId: 'radio-valve', quantity: 1 }], at: ON_THE_ROAD },
      foe: new Pokemon(SPECIES_BY_ID.onix, 16),
      beatenBy: 'ROCK TOMB hit for double 3 times.',
      knockedOutBy: "Knocked out by ONIX's ROCK TOMB.",
    });
  })(),
};
for (const [name, report] of Object.entries(reports)) {
  writeFileSync(`${out}/${name}.json`, JSON.stringify(report, null, 2));
  console.log(name, report.headline);
}
