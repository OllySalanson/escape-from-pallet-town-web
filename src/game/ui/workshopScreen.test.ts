import { describe, expect, it } from 'vitest';
import { workshopRoom, type WorkshopRoom } from '../base/workshopRoomArt';
import { workshopShown, type MachineShown, type WorkshopShown } from '../base/workshopShown';
import { Stash } from '../stash';
import { fixtureArt } from './fixturePicture';
import type { MachinePictures } from './machinePicture';
import { markAt, nearMachine, partsOnTheFloor, workshopFoot, workshopScreen } from './workshopScreen';

const pictures = (id: string): MachinePictures => {
  const { width, height } = fixtureArt(id)!;
  return { width, height, colour: `${id}-colour`, chalk: `${id}-chalk`, smallColour: `${id}-small-colour`, smallChalk: `${id}-small-chalk`, nearColour: `${id}-near-colour`, nearChalk: `${id}-near-chalk` };
};
const shownWith = (stock: Readonly<Record<string, number>> = {}, built: readonly string[] = []): WorkshopShown => {
  const stash = new Stash();
  Object.entries(stock).forEach(([itemId, count]) => stash.addItem(itemId, count));
  return workshopShown({ stash }, built);
};
const machine = (shown: WorkshopShown, id: string): MachineShown => shown.machines.find((each) => each.id === id)!;
const roomFor = (shown: WorkshopShown, touch = false): WorkshopRoom =>
  workshopRoom({ ...(touch ? { width: 375, height: 607, ratio: 2, world: 2 } : { width: 1200, height: 720, ratio: 1, world: 3 }), touch, machines: shown.machines.map(({ id }) => ({ id, ...pictures(id) })) });
const FIGURE = { src: 'somebody', width: 32, height: 64, foot: 8 };
const screenOf = (shown: WorkshopShown, touch = false): string => workshopScreen({ room: roomFor(shown, touch), shown, touch, you: FIGURE, brock: FIGURE, pictures });

describe("BROCK'S WORKSHOP on the page", () => {
  it('hangs every machine on the slate, in its colours once it stands and in chalk until then', () => {
    const markup = screenOf(shownWith({ 'parts-crate': 4 }, ['radio-mast']));
    expect(markup.match(/class="works-hung /g)).toHaveLength(7);
    expect(markup).toMatch(/is-built" data-machine="radio-mast"[^>]*><img src="radio-mast-colour"/);
    expect(markup).toMatch(/is-ready" data-machine="secure-locker-1"[^>]*><img src="secure-locker-1-chalk"/);
    expect(markup).toMatch(/is-waits" data-machine="secure-locker-2" aria-label="RESCUE II, after RESCUE I"/);
    expect(markup).not.toContain('padlock');
  });

  it('has the X where the others have it, a sign, and nobody but the two of them', () => {
    const markup = screenOf(shownWith());
    expect(markup).toContain('data-close');
    expect(markup).toContain('Brock’s Workshop</h1>');
    expect(markup).not.toContain('kit-board');
    expect(markup.match(/class="rescue-you works-who"/g)).toHaveLength(2);
  });

  it('draws them at half the size on a phone with room for no more, corners and all', () => {
    const shown = shownWith();
    const room = roomFor(shown, true);
    expect(room.hung.every(({ by }) => by === 2)).toBe(true);
    expect(screenOf(shown, true)).toContain('src="radio-mast-small-chalk"');
    const mast = room.hung.find(({ id }) => id === 'radio-mast')!;
    expect(markAt(mast, pictures('radio-mast'))).toContain(`width:calc(var(--u)*${pictures('radio-mast').width / 2 + 8})`);
  });
});

describe('the one on the floor', () => {
  const room = roomFor(shownWith());
  const risenOf = (shown: WorkshopShown): number => Number(/--risen:(\d+)/.exec(nearMachine(machine(shown, 'radio-mast'), room, pictures('radio-mast')))![1]);
  const tall = pictures('radio-mast').height * 2;

  it('has its colours as far up it as there are parts, never quite up with one still to find', () => {
    expect(risenOf(shownWith())).toBe(0);
    expect(risenOf(shownWith({ 'radio-valve': 2 }))).toBe(tall / 2);
    expect(risenOf(shownWith({ 'radio-valve': 3 }))).toBeLessThan(tall);
    expect(risenOf(shownWith({ 'radio-valve': 3, 'mooring-rope': 1 }))).toBe(tall);
  });

  it('is only chalk with no part in, and only itself with them all', () => {
    const none = nearMachine(machine(shownWith(), 'beacon'), room, pictures('beacon'));
    expect(none).toContain('beacon-near-chalk');
    expect(none).not.toContain('beacon-near-colour');
    const all = nearMachine(machine(shownWith({}, ['beacon']), 'beacon'), room, pictures('beacon'));
    expect(all).toContain('beacon-near-colour');
    expect(all).not.toContain('beacon-near-chalk');
  });

  it('has what it takes at its foot, counted, until it stands', () => {
    const shown = shownWith({ 'lamp-oil': 4, 'cable-coil': 1 });
    const parts = partsOnTheFloor(machine(shown, 'beacon'));
    expect(parts).toContain('<small>×4</small>');
    expect(parts).toMatch(/part-tag is-short" style="--have:33%"[^]*<small>1 of 3<\/small>/);
    expect(partsOnTheFloor(machine(shownWith({}, ['beacon']), 'beacon'))).toBe('');
  });
});

describe('the foot', () => {
  it('fills the big button as the parts come in, and says its key only once it can be pressed', () => {
    const short = workshopFoot(machine(shownWith({ 'parts-crate': 1 }), 'secure-locker-1'), false);
    expect(short).toMatch(/aria-disabled="true" style="--filled:25%"><span>Build<\/span>/);
    const ready = workshopFoot(machine(shownWith({ 'parts-crate': 4 }), 'secure-locker-1'), false);
    expect(ready).toMatch(/<kbd class="kit-cap">ENTER<\/kbd><span>Build<\/span>/);
    expect(ready).not.toContain('aria-disabled');
    expect(ready).not.toContain('--filled');
  });

  it('says what it does, and nothing about how many are built', () => {
    const foot = workshopFoot(machine(shownWith(), 'beacon'), true);
    expect(foot).toContain('<p class="kit-name">BEACON</p>');
    expect(foot).toContain('the spot you landed on is a way out too.');
    expect(foot).not.toMatch(/of 7|kit-cap/);
  });
});
