import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {}, Graphics: class {}, Image: class {} },
    Math: { Clamp: (value: number, min: number, max: number) => Math.min(max, Math.max(min, value)) },
  },
}));

import { ArenaView } from './arenaView';
import { NAME_PLATE_HEIGHT } from './valeOverview';
import { namePlatePlace, pitFrameFor, pitPointOf } from './arenaHall';
import { tileMiddle } from './arenaRim';
import { LOST_HAUL_PIT_LINE } from '../run/lostHaul';

/** A plate or its words: where it is, what it says, and whether it shows. */
function plate(width = 0) {
  return {
    x: 0,
    y: 0,
    text: '',
    width,
    visible: false,
    data: { width } as Record<string, number>,
    setVisible(visible: boolean) {
      this.visible = visible;
      return this;
    },
    setPosition(x: number, y: number) {
      this.x = x;
      this.y = y;
      return this;
    },
    setText(text: string) {
      this.text = text;
      this.width = text.length * 5;
      return this;
    },
    setData(key: string, value: number) {
      this.data[key] = value;
      return this;
    },
    getData(key: string) {
      return this.data[key];
    },
    clear() {
      return this;
    },
    fillStyle() {
      return this;
    },
    fillRect() {
      return this;
    },
  };
}

const MAP = 'greystone-vale';
const FRAME = pitFrameFor(384, 384);
/** MILL SQUARE's way in, and a tile of the rail it is seen well from. */
const LANDING = { x: 96, y: 161 };
const RAIL = tileMiddle({ x: 15, y: 38 });

/** Somebody at the rail with the way in named on its plate, and what the pit remembers. */
function atTheRail(raidProgress: object) {
  const seen = pitPointOf(LANDING, RAIL, FRAME);
  const view = {
    x: Math.round(seen.x) - 200,
    y: Math.round(seen.y) - 128,
    width: 400,
    height: 256,
    contains(x: number, y: number) {
      return x >= this.x && x < this.x + this.width && y >= this.y && y < this.y + this.height;
    },
  };
  const nameFrame = plate(70);
  const nameText = plate();
  const at = namePlatePlace(seen, { width: 70, height: NAME_PLATE_HEIGHT }, view)!;
  nameFrame.setPosition(at.x, at.y).setVisible(true);
  nameText.setText('MILL SQUARE').setVisible(true);
  const markFrame = plate();
  const markText = plate();
  const arena = Object.create(ArenaView.prototype) as ArenaView;
  Object.assign(arena as object, {
    scene: { cameras: { main: { worldView: view } } },
    game: { raidProgress },
    mapIdValue: MAP,
    frameValue: FRAME,
    peekDepthValue: 0,
    lookingAtRim: true,
    markShown: null,
    nameFrame,
    nameText,
    markFrame,
    markText,
  });
  (arena as unknown as { nameTheMark(player: { x: number; y: number }): void }).nameTheMark(RAIL);
  return { nameFrame, nameText, markFrame, markText };
}

const haulAt = (position: { x: number; y: number }) => ({
  lostHaul: { mapId: MAP, position, items: [{ itemId: 'potion', quantity: 1 }], pokemon: [] },
});

describe('the two plates over the pit', () => {
  it('names what was lost and not the way in, fallen beside where they landed', () => {
    const { nameFrame, nameText, markFrame, markText } = atTheRail(haulAt({ x: LANDING.x + 1, y: LANDING.y + 2 }));
    expect(markText.text).toBe(LOST_HAUL_PIT_LINE);
    expect([markFrame.visible, markText.visible]).toEqual([true, true]);
    expect([nameFrame.visible, nameText.visible]).toEqual([false, false]);
  });

  it('names both when they fell a walk away', () => {
    const { nameFrame, nameText, markFrame, markText } = atTheRail(haulAt({ x: LANDING.x + 12, y: LANDING.y + 23 }));
    expect([markFrame.visible, markText.visible]).toEqual([true, true]);
    expect([nameFrame.visible, nameText.visible]).toEqual([true, true]);
  });

  it('keeps the way in over an old raid of theirs that ended beside it', () => {
    const { nameFrame, nameText, markFrame, markText } = atTheRail({
      raidMemory: { marks: [{ mapId: MAP, ...LANDING, kind: 'fell', line: 'SQUIRTLE FELL HERE' }] },
    });
    expect(markText.text).toBe('SQUIRTLE FELL HERE');
    expect([markFrame.visible, markText.visible]).toEqual([false, false]);
    expect([nameFrame.visible, nameText.visible]).toEqual([true, true]);
  });
});
