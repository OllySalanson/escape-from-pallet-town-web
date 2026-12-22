import { MoveCategory, type MoveBase } from '../pokemon/MoveBase';
import { PokemonType } from '../pokemon/PokemonType';
import type { MoveArtName } from './moveArt';

/**
 * An attack that looks like what it is: flames for EMBER, bubbles for BUBBLE,
 * a vine that cracks for VINE WHIP. Before this every move in the game was the
 * same lean and the same white blink, and only its name said which it was.
 *
 * Nothing waits for it. The blow lands when it always did, and the picture is
 * timed back from that moment, so a flame gets there as the blow does; what is
 * left over burns out beside the bar going down. A press reads on through it as
 * it always could. A player who asked for less motion sees the lean and no more.
 *
 * The first moves a new player meets are here by name, the three partners' and
 * the first wild ones', and any other of the same type borrows its type's own.
 * A move with nothing here is shown as it always was. `MOVE_PICTURES` false is
 * every move shown as it always was.
 */
export const MOVE_PICTURES = true;

export type MoveLook =
  | 'fire' | 'bubbles' | 'water' | 'leaves' | 'whip' | 'claws' | 'blow' | 'dash' | 'peck' | 'sting'
  | 'gust' | 'sand' | 'thread' | 'spark' | 'voice' | 'seeds' | 'sip' | 'sweep';

const BY_NAME: Readonly<Record<string, MoveLook>> = {
  Bubble: 'bubbles', 'Bubble Beam': 'bubbles',
  'Vine Whip': 'whip', 'Leech Seed': 'seeds',
  Absorb: 'sip', 'Mega Drain': 'sip', 'Giga Drain': 'sip', 'Leech Life': 'sip',
  Scratch: 'claws', Slash: 'claws', 'Fury Swipes': 'claws', 'Metal Claw': 'claws', 'Dragon Claw': 'claws', 'Crush Claw': 'claws', Cut: 'claws',
  'Quick Attack': 'dash', 'Extreme Speed': 'dash',
  Peck: 'peck', 'Fury Attack': 'peck', 'Horn Attack': 'peck', 'Drill Peck': 'peck',
  'Sand Attack': 'sand', 'Mud-Slap': 'sand', 'Mud Slap': 'sand',
  'String Shot': 'thread', 'Spider Web': 'thread',
  'Thunder Wave': 'spark',
  'Low Kick': 'sweep',
  Growl: 'voice', Roar: 'voice', Screech: 'voice', Supersonic: 'voice', Sing: 'voice',
};

const BY_TYPE: Partial<Record<PokemonType, MoveLook>> = {
  [PokemonType.Fire]: 'fire',
  [PokemonType.Water]: 'water',
  [PokemonType.Grass]: 'leaves',
  [PokemonType.Electric]: 'spark',
  [PokemonType.Flying]: 'gust',
  [PokemonType.Poison]: 'sting',
  [PokemonType.Normal]: 'blow',
  [PokemonType.Fighting]: 'blow',
};

/** What a move looks like, or null for one that is only its lean and its blink. */
export function moveLook(move: Pick<MoveBase, 'name' | 'type' | 'power' | 'category'>): MoveLook | null {
  if (!MOVE_PICTURES) {
    return null;
  }
  return BY_NAME[move.name] ?? (move.power > 0 && move.category !== MoveCategory.Status ? BY_TYPE[move.type] : undefined) ?? null;
}

export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** One picture of an attack, at a moment: where its middle is, in the Pokemon's own pixels from the attacker. */
export interface MoveBit {
  readonly art: MoveArtName;
  readonly frame: number;
  readonly x: number;
  readonly y: number;
  readonly flipX?: boolean;
  readonly flipY?: boolean;
}

/** How long after the blow the last of it is gone. */
export const MOVE_AFTER_MS = 380;

const mix = (a: number, b: number, share: number): number => a + (b - a) * share;
/** The same scatter every time: no dice, so nothing a raid is seeded by is spent on a picture. */
export const scatter = (index: number, spread: number): number => (((index * 7 + 3) % 11) / 10 - 0.5) * 2 * spread;

/** Things thrown one after another: the first is there as the blow lands. */
function thrown(since: number, lands: number, to: Spot, count: number, gap: number, flight: number, each: (index: number, share: number, x: number, y: number) => MoveBit | null, there: (index: number, after: number) => MoveBit | null): MoveBit[] {
  const bits: MoveBit[] = [];
  for (let index = 0; index < count; index += 1) {
    const share = (since - (lands - flight + index * gap)) / flight;
    if (share < 0) continue;
    const bit = share < 1 ? each(index, share, to.x * share, to.y * share) : there(index, (share - 1) * flight);
    if (bit) bits.push(bit);
  }
  return bits;
}

/** The star a blow makes where it lands, and the sparks off it. */
function struck(after: number, at: Spot, small = false): MoveBit[] {
  if (after < 0 || after >= 200) return [];
  const bits: MoveBit[] = [{ art: 'star', frame: after < 35 || (small && after < 90) ? 0 : small ? 2 : after < 110 ? 1 : 2, x: at.x, y: at.y }];
  for (let index = 0; index < 4; index += 1) {
    const out = 6 + (after / 200) * 16;
    bits.push({ art: 'chip', frame: 0, x: at.x + (index % 2 ? out : -out), y: at.y + (index < 2 ? -out : out) * 0.7 });
  }
  return bits;
}

/**
 * Every picture of `look`, this long after its line went up. `lands` is when
 * the blow does. `to` is the middle of whoever it is aimed at, from the middle
 * of whoever threw it: up and to the right for the player's, down and to the
 * left for a foe's. A big hit has a star of its own (`HitBurst.ts`), so a blow
 * that is `starred` leaves this one out: two of them read as two hits.
 */
export function moveBits(look: MoveLook, since: number, lands: number, to: Spot, starred = false): readonly MoveBit[] {
  const bits = bitsOf(look, since, lands, to);
  return starred ? bits.filter(({ art }) => art !== 'star') : bits;
}

function bitsOf(look: MoveLook, since: number, lands: number, to: Spot): readonly MoveBit[] {
  if (since < 0 || since >= lands + MOVE_AFTER_MS) {
    return [];
  }
  const after = since - lands;
  const away = Math.sign(to.x) || 1;
  const flipX = away < 0;
  const beat = Math.floor(since / 60);
  switch (look) {
    case 'fire':
      return thrown(since, lands, to, 6, 40, 250,
        (index, share, x, y) => ({ art: share < 0.25 ? 'ember' : 'flame', frame: share < 0.25 ? 0 : (beat + index) % 2, x, y: y + Math.sin(share * Math.PI) * -8 + scatter(index, 5) }),
        (index, there) => there > 170 ? null : {
          art: there > 120 ? 'ember' : index % 2 ? 'flame' : 'blaze', frame: there > 120 ? 0 : (beat + index) % 2,
          x: to.x + scatter(index, 17), y: to.y + 14 - (index % 3) * 9 - there / 14,
        });
    case 'bubbles':
      return thrown(since, lands, to, 8, 32, 330,
        (index, share, x, y) => ({ art: (['bubbleSmall', 'bubble', 'bubbleBig'] as const)[share < 0.2 ? 0 : (index % 2) + 1], frame: 0, x, y: y + Math.sin(share * Math.PI * 2 + index) * 6 + scatter(index, 6) }),
        (index, there) => there > 90 ? null : { art: 'pop', frame: 0, x: to.x + scatter(index, 15), y: to.y + scatter(index + 4, 14) });
    case 'water':
      return thrown(since, lands, to, 12, 18, 230,
        (index, share, x, y) => ({ art: index % 3 ? 'drop' : 'bubbleSmall', frame: 0, x, y: y - Math.sin(share * Math.PI) * 12 + scatter(index, 3) }),
        (index, there) => there > 150 ? null : { art: 'drop', frame: 0, x: to.x + scatter(index, 8) * (1 + there / 70), y: to.y - 4 + scatter(index + 3, 6) - Math.sin((there / 150) * Math.PI) * 10 });
    case 'leaves':
      return thrown(since, lands, to, 6, 38, 240,
        (index, share, x, y) => ({ art: (beat + index) % 2 ? 'leaf' : 'leafFlat', frame: 0, x, y: y + scatter(index, 10) * (1 - share), flipX: (Math.floor(beat / 2) + index) % 2 === 0 }),
        (index, there) => there > 160 ? null : { art: Math.floor(there / 60) % 2 ? 'leafFlat' : 'leaf', frame: 0, x: to.x + scatter(index, 10) + (away * there) / 8, y: to.y + scatter(index + 2, 12) + there / 10, flipX: index % 2 === 0 });
    case 'whip': {
      // Out along a curve, taut as the blow lands, then back: a rope of links, its tip a leaf.
      const LINKS = 42;
      const reach = after < 0 ? Math.max(0, 1 + after / 170) ** 0.7 : Math.max(0, 1 - after / 150);
      if (reach <= 0) return [];
      const slack = after < 0 ? 26 * (1 - reach) + 5 : 5 + after / 12;
      const bits: MoveBit[] = Array.from({ length: Math.ceil(LINKS * reach) }, (_link, index) => {
        const share = index / LINKS;
        return { art: 'vine', frame: 0, x: to.x * share, y: to.y * share - Math.sin(share * Math.PI) * slack + Math.sin(share * 9 + since / 40) * 2 };
      });
      bits.push({ art: 'leaf', frame: 0, x: to.x * reach, y: to.y * reach - Math.sin(reach * Math.PI) * slack - 3, flipX });
      return [...bits, ...struck(after, to), ...(after < 0 ? [] : Array.from({ length: 4 }, (_leaf, index): MoveBit => ({
        art: Math.floor(after / 70 + index) % 2 ? 'leafFlat' : 'leaf', frame: 0, x: to.x + scatter(index * 3, 20), y: to.y - 10 + scatter(index, 6) + after / 11, flipX: index % 2 === 0,
      })))];
    }
    case 'claws': {
      const at = after + 45;
      return at < 0 || at >= 230 ? [] : [{ art: 'claws', frame: at < 30 ? 0 : at < 60 ? 1 : at < 160 ? 2 : 3, x: to.x, y: to.y, flipX }];
    }
    case 'blow':
      return struck(after, { x: to.x - away * 6, y: to.y + 2 });
    case 'dash': {
      // Three streaks across the gap, quicker than anything else here, and the blow.
      const share = 1 + after / 130;
      const streaks: MoveBit[] = share < 0 || share > 1.2 ? [] : Array.from({ length: 5 }, (_streak, index) => ({ art: 'thread', frame: 0, x: to.x * Math.max(0, share - index * 0.09), y: to.y * Math.max(0, share - index * 0.09) + (index % 2 ? 5 : -5) }));
      return [...streaks, ...struck(after, { x: to.x - away * 6, y: to.y + 2 })];
    }
    case 'sweep': {
      // A foot along the ground and through their legs, the dust it raises behind it, and the knock at their feet.
      // The player's own stands behind the panel from the knees down, so there it goes by a little higher.
      const FEET = to.y > 0 ? 14 : 22;
      const across = (after + 130) / 260;
      if (across < 0 || across > 1.35) return struck(after, { x: to.x, y: to.y + FEET - 5 }, true);
      const foot = to.x - away * mix(38, -26, Math.min(1, across) ** 0.8);
      const dust = Array.from({ length: 7 }, (_grain, index): MoveBit | null => {
        const old = across - index * 0.11;
        return old <= 0 ? null : {
          art: 'grain', frame: index % 2, x: to.x - away * mix(38, -26, Math.min(1, old) ** 0.8) - away * 9,
          y: to.y + FEET + 3 - Math.sin(Math.min(1, index / 6) * Math.PI) * 5 - (index % 3),
        };
      }).filter((bit) => bit !== null);
      return [
        ...dust,
        ...(across > 1 ? [] : [{ art: 'foot', frame: 0, x: foot, y: to.y + FEET - 2, flipX } as const]),
        ...struck(after, { x: to.x, y: to.y + FEET - 5 }, true),
      ];
    }
    case 'peck':
      return struck(after, { x: to.x - away * 4, y: to.y - 6 }, true);
    case 'sting':
      return thrown(since, lands, to, 3, 60, 170,
        (index, _share, x, y) => ({ art: 'needle', frame: 0, x, y: y + (index - 1) * 6, flipX, flipY: to.y > 0 }),
        (index, there) => there > 100 ? null : { art: 'venom', frame: 0, x: to.x + (index - 1) * 9, y: to.y + (index - 1) * 5 + there / 8 });
    case 'gust':
      // Round and round whoever it is, rising, from before the blow to after it.
      return since < lands - 220 || after > 230 ? [] : Array.from({ length: 6 }, (_ring, index) => {
        const turn = since / 62 + index * 1.05;
        const up = (((since - lands + 220) / 450 + index / 6) % 1) * 56;
        return { art: 'gust', frame: index % 2, x: to.x + Math.cos(turn) * (12 + up / 6), y: to.y + 26 - up, flipX: Math.sin(turn) > 0 };
      });
    case 'sand':
      return thrown(since, lands, to, 16, 14, 210,
        (index, share, x, y) => ({ art: 'grain', frame: index % 2, x: x + scatter(index, 6), y: y + 10 * (1 - share) - Math.sin(share * Math.PI) * 14 + scatter(index + 5, 14) * share }),
        (index, there) => there > 120 ? null : { art: 'grain', frame: 1, x: to.x + scatter(index, 16), y: to.y + scatter(index + 5, 14) + there / 9 });
    case 'thread': {
      const reach = after < 0 ? 1 + after / 260 : 1;
      if (reach <= 0 || after > 240) return [];
      const line = after > 120 ? [] : Array.from({ length: Math.ceil(30 * reach) }, (_link, index): MoveBit => {
        const share = index / 30;
        return { art: 'thread', frame: 0, x: to.x * share, y: to.y * share + Math.sin(share * 14 - since / 30) * 5 * (1 - share * 0.5) };
      });
      // Then it is round them, a turn at a time from the feet up.
      const turns = after < 0 ? 0 : Math.min(3, Math.floor(after / 45) + 1);
      const round = Array.from({ length: turns * 12 }, (_link, index): MoveBit => {
        const across = (index % 12) / 5.5 - 1;
        return { art: 'thread', frame: 0, x: to.x + across * 19, y: to.y + 13 - Math.floor(index / 12) * 11 + across * 3 + (1 - across * across) * 4 };
      });
      return [...line, ...round];
    }
    case 'spark': {
      if (after < -120 || after > 260) return [];
      const flicker = Math.floor((after + 120) / 45);
      return Array.from({ length: 4 }, (_bolt, index): MoveBit => ({
        art: (flicker + index) % 3 === 2 ? 'fork' : 'bolt', frame: (flicker + index) % 3 === 2 ? 0 : (flicker + index) % 2,
        x: to.x + scatter(index + flicker * 2, 21), y: to.y + scatter(index * 3 + flicker, 20),
      })).filter((_bolt, index) => (index + flicker) % 4 !== 0);
    }
    case 'voice':
      return thrown(since, lands, to, 4, 70, 300,
        (_index, share, _x, y) => ({ art: 'voice', frame: 0, x: mix(away * 20, to.x, share), y: y - 6 * (1 - share), flipX }),
        () => null);
    case 'seeds':
      return thrown(since, lands, to, 3, 50, 300,
        (index, share, x, y) => ({ art: 'seed', frame: 0, x: x + (index - 1) * 12 * share, y: y - Math.sin(share * Math.PI) * 30 + 14 * share }),
        (index, there) => ({ art: there < 90 ? 'seed' : 'sprout', frame: 0, x: to.x + (index - 1) * 12, y: to.y + 14 }));
    case 'sip':
      // Out of them and home: the one that comes back.
      return after < 0 ? [] : Array.from({ length: 7 }, (_drop, index): MoveBit | null => {
        const share = (after - index * 25) / 220;
        return share < 0 || share >= 1 ? null : { art: 'glow', frame: share < 0.75 ? 0 : 1, x: to.x * (1 - share) + scatter(index, 12) * (1 - share), y: to.y * (1 - share) - Math.sin(share * Math.PI) * (10 + (index % 3) * 8) };
      }).filter((bit) => bit !== null);
  }
}
