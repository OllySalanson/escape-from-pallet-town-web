import { describe, expect, it } from 'vitest';
import { computeStage } from '../display/stage';
import { roomZoom, screenRectOnWorld, UPRIGHT_ROOM_ZOOM, worldRectOnScreen } from './roomZoom';

const ROOM = { room: true, hall: false };
const YARD = { room: false, hall: false };
const HALL = { room: true, hall: true };

describe('a room on a phone held upright', () => {
  it('is drawn twice over on a stage taller than wide, and only in a room that is not the hall', () => {
    const upright = computeStage(390, 664, 3);
    expect(upright.height).toBeGreaterThan(upright.width);
    expect(roomZoom(upright, ROOM)).toBe(UPRIGHT_ROOM_ZOOM);
    expect(roomZoom(upright, YARD)).toBe(1);
    expect(roomZoom(upright, HALL)).toBe(1);
  });

  it('is drawn as it always was on a desktop window and on a phone on its side', () => {
    for (const [width, height, ratio] of [
      [1280, 720, 1],
      [1366, 768, 1],
      [800, 600, 1],
      [844, 390, 3],
      [740, 360, 3],
    ] as const) {
      expect(roomZoom(computeStage(width, height, ratio), ROOM)).toBe(1);
    }
  });

  it('turns the screen into the world and back, whatever the zoom', () => {
    const view = { left: 40, top: 16 };
    const box = { x: 8, y: 300, width: 224, height: 48 };
    expect(screenRectOnWorld(box, view, 1)).toEqual({ x: 48, y: 316, width: 224, height: 48 });
    const onWorld = screenRectOnWorld(box, view, 2);
    expect(onWorld).toEqual({ x: 44, y: 166, width: 112, height: 24 });
    expect(worldRectOnScreen(onWorld, view, 2)).toEqual(box);
    expect(worldRectOnScreen({ x: 56, y: 32, width: 16, height: 16 }, view, 2)).toEqual({ x: 32, y: 32, width: 32, height: 32 });
  });
});
