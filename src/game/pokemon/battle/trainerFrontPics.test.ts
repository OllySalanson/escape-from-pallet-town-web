import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EVERY_HUNTER, HUNTER_RIVALS } from '../../world/hunters';
import { DEFAULT_HUNTER_TUNING, createHunterTrainer } from '../../world/hunter';
import { boutTrainer } from '../../base/arenaBouts';
import { trainerPicSpot } from '../../scenes/battlePresentation';
import { BASE_STAGE_WIDTH, MAX_STAGE_WIDTH } from '../../display/stage';
import { TRAINER_FRONT_PIC_IDS, trainerFrontPicPath } from './trainerFrontPics';

/** A PNG's size and colour type, read off its header. */
const pngHeader = (path: string): { width: number; height: number; colourType: number } => {
  const file = readFileSync(join(process.cwd(), 'public', path));
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20), colourType: file[25] };
};

describe('trainer pictures', () => {
  it('has one for every hunter, and the hunter fight and the arena bout both name it', () => {
    for (const rival of EVERY_HUNTER) {
      expect(TRAINER_FRONT_PIC_IDS).toContain(rival.id);
      expect(createHunterTrainer(0, false, { ...DEFAULT_HUNTER_TUNING, rivalId: rival.id }).frontPic).toBe(rival.id);
    }
    for (const rival of HUNTER_RIVALS) {
      expect(boutTrainer(rival, []).frontPic).toBe(rival.id);
    }
  });

  it("ships each as FireRed's 64x64 frame with a clear background (scripts/cut-frlg-trainer-pics.mjs)", () => {
    for (const id of TRAINER_FRONT_PIC_IDS) {
      expect(pngHeader(trainerFrontPicPath(id))).toEqual({ width: 64, height: 64, colourType: 6 });
    }
  });

  it("stands a trainer on the foe's platform, at a foe's size, whole on the screen", () => {
    const spot = trainerPicSpot();
    // Feet on the frame's last row but one, on the rim a single foe stands on.
    expect(spot.y + (32 - 1) * spot.scale).toBe(90);
    expect(spot.y - 32 * spot.scale).toBeGreaterThanOrEqual(0);
    // It comes in from, and goes back to, wholly off the widest screen.
    expect(spot.offX - 32 * spot.scale).toBeGreaterThanOrEqual((BASE_STAGE_WIDTH + MAX_STAGE_WIDTH) / 2);
  });
});

