import { beforeEach, describe, expect, it, vi } from 'vitest';

const drawn = vi.hoisted(() => ({ prompt: null as null | { lines: readonly string[]; options: readonly string[]; onChoose: (index: number) => void; selected: number }, thrown: [] as string[] }));

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: (key: { justDown?: boolean }) => key?.justDown === true } },
  },
}));
vi.mock('../ui/ChoicePrompt', () => ({
  ChoicePrompt: class {
    private selected: number;
    private readonly options: NonNullable<typeof drawn.prompt>;
    public constructor(_scene: unknown, options: NonNullable<typeof drawn.prompt>) {
      drawn.prompt = options;
      this.options = options;
      this.selected = options.selected;
    }
    public moveSelection(step: number): boolean {
      this.selected = Math.max(0, Math.min(1, this.selected + step));
      return true;
    }
    public confirm(): void {
      this.options.onChoose(this.selected);
    }
    public answer(index: number): void {
      this.selected = index;
      this.confirm();
    }
    public destroy(): void {
      drawn.prompt = null;
    }
  },
}));
vi.mock('../ui/HandedOver', () => ({
  HandedOver: {
    of: (_scene: unknown, things: readonly { itemId: string }[], _from: unknown, _to: unknown, held: unknown) => {
      drawn.thrown.push(`${things[0].itemId} ${held ? 'held up' : 'thrown'}`);
      return { update: () => true, destroy: () => undefined };
    },
  },
}));

import { Bag } from '../items';
import { Pokemon, PokemonParty } from '../pokemon';
import { CHARMANDER } from '../pokemon/species';
import { HunterPack, createHunterPack } from '../world/hunterPack';
import { WorldScene } from './WorldScene';

function caught({ items = { potion: 3 }, errandId = 'oaks-parcel', enraged = false }: { items?: Record<string, number>; errandId?: string; enraged?: boolean } = {}) {
  drawn.prompt = null;
  drawn.thrown = [];
  const at = { x: 21, y: 20 };
  const hunters = createHunterPack([{ id: 'patch', name: 'THE PATCH', rects: [{ x: 0, y: 0, width: 60, height: 40 }], post: at, route: [at] }], ['blue']);
  Object.assign(hunters[0], { mode: 'chase', position: at });
  const pack = new HunterPack(hunters);
  pack.engagedId = hunters[0].id;
  const bag = new Bag();
  Object.entries(items).forEach(([id, count]) => bag.add(id, count));
  const written: Record<string, number>[] = [];
  const handedOver = vi.fn();
  const key = () => ({ justDown: false });
  const controls = { interact: [key()], back: key(), left: key(), right: key(), up: key(), down: key(), a: key(), d: key(), w: key(), s: key() };
  const time = { now: 10_000 };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    bag,
    time,
    controls,
    keyPresses: { justPressed: (one: { justDown: boolean }) => one.justDown },
    scale: { width: 320, height: 240 },
    currentTile: { x: 20, y: 20 },
    party: new PokemonParty([new Pokemon(CHARMANDER, 8)]),
    reducedMotion: false,
    hunterPackHere: () => pack,
    packWorld: () => ({ width: 60, height: 40, blocked: () => false, player: { x: 20, y: 20 }, heading: { x: 20, y: 20 } }),
    writeRaid: () => written.push(bag.toJSON() as Record<string, number>),
    runSession: {
      manager: { isEnraged: enraged, snapshot: () => ({ foundItems: [] }), registerHandedOver: handedOver },
      secureSlot: {},
      hunterTeams: { blue: {} },
      plan: { guidedMission: { errandId, itemId: errandId } },
    },
  });
  const fight = vi.fn();
  const asked = (scene as unknown as { askToHandOver(fight: () => void): boolean }).askToHandOver(fight);
  const press = (one: { justDown: boolean }) => {
    one.justDown = true;
    (scene as unknown as { handleTrainerPromptInput(): void }).handleTrainerPromptInput();
    one.justDown = false;
  };
  return { asked, fight, bag, hunter: hunters[0], pack, written, handedOver, controls, press, time, scene };
}

describe('caught, and asked for something', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  });

  it('is one question about one thing, held up while it waits, with the fight lit', () => {
    const { asked, fight } = caught();
    expect(asked).toBe(true);
    expect(fight).not.toHaveBeenCalled();
    expect(drawn.prompt?.lines).toEqual(['Fight BLUE for your POTION?']);
    expect(drawn.prompt?.options).toEqual(['FIGHT', 'HAND IT OVER']);
    expect(drawn.prompt?.selected).toBe(0);
    expect(drawn.thrown).toEqual(['potion held up']);
  });

  // His starter's face flies to the clock after his line, and the question goes up as it lands. The rest of that
  // frame went on, so BLUE, still beside the player, caught them again: handed the POTION, he said his line and fought.
  it('has the frame the catch ends in, so nobody is caught again under the question', () => {
    const { scene } = caught();
    const asks = vi.fn();
    Object.assign(scene as object, {
      cutscene: {
        player: { advance: () => ({ actors: [], sounds: [], fade: null, speech: null, flights: [], landings: [], waitingForPlayer: false, done: true }) },
        marks: new Map(),
        waitingForPlayer: false,
        resolutionHeld: true,
      },
      handleRunResolutionComplete: asks,
    });
    expect((scene as unknown as { advanceCutscene(ms: number): boolean }).advanceCutscene(16)).toBe(true);
    expect(asks).toHaveBeenCalledOnce();
  });

  it('fights on OK, and keeps the thing', () => {
    const { press, controls, time, fight, bag, hunter } = caught();
    time.now += 400;
    press(controls.interact[0]);
    expect(fight).toHaveBeenCalledOnce();
    expect(bag.count('potion')).toBe(3);
    expect(hunter.mode).toBe('chase');
  });

  it('hands it over on BACK: one of them gone, written down, and the hunter off with it', () => {
    const { press, controls, time, fight, bag, hunter, pack, written, handedOver } = caught();
    time.now += 400;
    press(controls.back);
    expect(fight).not.toHaveBeenCalled();
    expect(bag.count('potion')).toBe(2);
    expect(written).toEqual([expect.objectContaining({ potion: 2 })]);
    expect(handedOver.mock.calls).toEqual([['potion']]);
    expect(hunter.mode).toBe('leaving');
    expect(pack.engagedId).toBeNull();
    expect(drawn.thrown).toEqual(['potion held up', 'potion thrown']);
  });

  it('takes no answer from the press that read the line before it', () => {
    const { press, controls, fight, bag } = caught();
    press(controls.interact[0]);
    press(controls.back);
    expect(fight).not.toHaveBeenCalled();
    expect(bag.count('potion')).toBe(3);
  });

  it('is not asked with nothing to take, on a raid that is still a lesson, or once the clock has run out', () => {
    expect(caught({ items: {} }).asked).toBe(false);
    expect(caught({ items: { 'oaks-parcel': 1 } }).asked).toBe(false);
    expect(caught({ errandId: 'medicine-bag' }).asked).toBe(false);
    expect(caught({ enraged: true }).asked).toBe(false);
  });
});
