import { describe, expect, it } from 'vitest';
import { WORKSHOP_UPGRADES } from '../hub/workshop';
import { Stash } from '../stash';
import { machinePress, workshopShown, type MachineShown } from './workshopShown';

const vault = (stock: Readonly<Record<string, number>> = {}): { stash: Stash } => {
  const stash = new Stash();
  Object.entries(stock).forEach(([itemId, count]) => stash.addItem(itemId, count));
  return { stash };
};
const machine = (id: string, stock: Readonly<Record<string, number>> = {}, built: readonly string[] = []): MachineShown =>
  workshopShown(vault(stock), built).machines.find((each) => each.id === id)!;

describe("what BROCK'S WORKSHOP shows", () => {
  it('has every machine he can build, named in capitals, with one line of what it does', () => {
    const { machines } = workshopShown(vault(), []);
    expect(machines.map(({ id }) => id)).toEqual(WORKSHOP_UPGRADES.map(({ id }) => id));
    for (const { name, does } of machines) {
      expect(name).toBe(name.toUpperCase());
      // Two lines of the foot of a small phone, and no more.
      expect(does.length, does).toBeLessThanOrEqual(72);
      expect(does, does).not.toMatch(/Pok[ée]mon|\bOak\b/);
    }
  });

  it('fills one as its parts come in, and never past what it takes', () => {
    expect(machine('radio-mast')).toMatchObject({ state: 'short', share: 0 });
    expect(machine('radio-mast', { 'radio-valve': 2 })).toMatchObject({ state: 'short', share: 0.5, parts: [{ held: 2, quantity: 3 }, { held: 0, quantity: 1 }] });
    // Nine valves do not make up for the rope.
    expect(machine('radio-mast', { 'radio-valve': 9 })).toMatchObject({ state: 'short', share: 0.75 });
    expect(machine('radio-mast', { 'radio-valve': 3, 'mooring-rope': 1 })).toMatchObject({ state: 'ready', share: 1 });
  });

  it('says nothing of parts for one that stands, or one that waits on another', () => {
    expect(machine('secure-locker-2', { 'parts-crate': 9 })).toMatchObject({ state: 'waits', share: 0, parts: [], after: 'RESCUE I' });
    expect(machine('secure-locker-1', {}, ['secure-locker-1'])).toMatchObject({ state: 'built', share: 1, parts: [] });
  });

  it('opens on what can be built, else on the one the player is nearest to', () => {
    expect(workshopShown(vault(), []).next).toBe('secure-locker-1');
    expect(workshopShown(vault({ 'radio-valve': 2 }), []).next).toBe('radio-mast');
    expect(workshopShown(vault({ 'linen-roll': 4 }), []).next).toBe('recovery-bay-1');
    const all = WORKSHOP_UPGRADES.map(({ id }) => id);
    expect(all).toContain(workshopShown(vault(), all).next);
  });
});

describe('the one press there is for a machine', () => {
  it('is BUILD, green as far as there are parts and pressed only with all of them', () => {
    expect(machinePress(machine('secure-locker-1', { 'parts-crate': 1 }))).toEqual({ word: 'Build', goes: null, filled: 0.25 });
    expect(machinePress(machine('secure-locker-1', { 'parts-crate': 4 }))).toEqual({ word: 'Build', goes: 'build', filled: 1 });
  });

  it('is MOVE for one that stands and has somewhere else to stand', () => {
    expect(machinePress(machine('radio-mast', {}, ['radio-mast']))).toMatchObject({ word: 'Move', goes: 'move' });
    expect(machinePress(machine('quarantine-ward', {}, ['quarantine-ward']))).toMatchObject({ word: 'Built', goes: null });
  });

  it('says what has to stand first', () => {
    expect(machinePress(machine('recovery-bay-2'))).toEqual({ word: 'After HEALING MACHINE I', goes: null, filled: 0 });
  });
});
