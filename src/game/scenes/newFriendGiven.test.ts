import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

const seen = vi.hoisted(() => [] as { readonly what: string; readonly line: string; readonly from?: { x: number; y: number }; readonly tile?: { x: number; y: number } }[]);
const now = vi.hoisted(() => ({ line: '' }));

vi.mock('../audio/AudioManager', () => ({ audioManager: new Proxy({}, { get: () => () => undefined }) }));

vi.mock('../ui/NewFriend', () => ({
  FRIEND_MIDDLE_Y: 22,
  NewFriend: class {
    public readonly at = { x: 1, y: 2 };
    public constructor(_scene: unknown, comes: { species: string; tile: { x: number; y: number } }) {
      seen.push({ what: `${comes.species} out`, line: now.line, tile: comes.tile });
    }
    public update(): void {}
    public destroy(): void {
      seen.push({ what: 'gone from there', line: now.line });
    }
  },
}));

vi.mock('../ui/HandedOver', () => {
  const held = (what: string, line: string) => ({ putAway: () => seen.push({ what: `${what} put away`, line }), destroy: () => undefined });
  return {
    HandedOver: {
      of: () => held('a thing', now.line),
      somebody: (_scene: unknown, _who: unknown, from: { x: number; y: number }) => {
        seen.push({ what: 'jumps up', line: now.line, from });
        return held('it', now.line);
      },
    },
  };
});

import { ERRANDS } from '../hub/errands';
import { BaseScene } from './BaseScene';

const BILL = { x: 14, y: 43 };
const YOU = { x: 15, y: 43 };
const HERE_IT_IS = 'Look after my EEVEE';

/** BILL paid in his EEVEE for the OLD AMBER, on open ground but for the tiles in `shut`. */
function billGives(options: { readonly shut?: readonly { x: number; y: number }[]; readonly art?: boolean } = {}): void {
  const errand = ERRANDS.find(({ id }) => id === 'old-amber')!;
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    currentTile: YOU,
    facing: 'left',
    still: false,
    escort: { step: 'done' },
    handed: null,
    partner: null,
    savedGame: { raidProgress: {} },
    player: { stop: () => undefined, setFrame: () => undefined },
    textures: { exists: () => options.art ?? true, get: () => ({ has: () => true }) },
    saveManager: { completeErrand: () => ({ errand, reward: errand.reward }), load: () => null },
    showHint: () => undefined,
    stopThinkingOf: () => undefined,
    giftTold: () => undefined,
    handAcross: () => undefined,
    isBlocked: (tile: { x: number; y: number }) => (options.shut ?? []).some(({ x, y }) => x === tile.x && y === tile.y),
    someoneElseOn: () => false,
    say: (lines: readonly string[], _about: unknown, then: () => void, onLine: (index: number) => void) => {
      lines.forEach((line, index) => {
        now.line = line;
        onLine(index);
      });
      then();
    },
  });
  (scene as unknown as { sayFavour(beat: unknown, about: unknown, then: () => void, answered: () => void): void }).sayFavour({ kind: 'thanks', errand }, [BILL], () => undefined, () => undefined);
}

describe('BILL gives you his EEVEE', () => {
  beforeEach(() => {
    seen.length = 0;
  });

  it('is out beside him as he says it, and in your arms on the line that says it is yours', () => {
    billGives();
    expect(seen.map(({ what }) => what)).toEqual(['eevee out', 'gone from there', 'jumps up', 'it put away']);
    expect(seen[0].line).toContain(HERE_IT_IS);
    expect(seen[0].tile).toEqual({ x: 14, y: 44 });
    expect(seen[2].line).toBe('You received an EEVEE.');
    expect(seen[2].from, 'from where it stands').toEqual({ x: 1, y: 2 });
  });

  it('jumps out of his own hands where there is no ground for it to stand on', () => {
    billGives({ shut: [{ x: 14, y: 44 }, { x: 13, y: 43 }, { x: 14, y: 42 }] });
    expect(seen.map(({ what }) => what)).toEqual(['jumps up', 'it put away']);
    expect(seen[0].from).toEqual({ x: 14 * 16 + 8, y: 43 * 16 + 4 });
  });

  it('is the words alone when there is no picture of it to show', () => {
    billGives({ art: false });
    expect(seen).toEqual([]);
  });
});
